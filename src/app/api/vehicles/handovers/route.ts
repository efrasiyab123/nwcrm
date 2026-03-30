import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function getCurrentUser(req: NextRequest): Promise<{ id: string; role?: string } | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  if (typeof id !== 'string') return null
  return { id, role: token?.role as string | undefined }
}

/** Teslim geçmişi listele (araç / personel / tarih filtreli). onlyOpen=true ise personel sadece kendi açık kayıtlarını görür. */
export async function GET(req: NextRequest) {
  try {
    if (!(prisma as { vehicleHandover?: unknown }).vehicleHandover) {
      return NextResponse.json(
        { error: 'Veritabanı modelleri yüklenemedi. Lütfen "npx prisma generate" çalıştırıp sunucuyu yeniden başlatın.' },
        { status: 503 }
      )
    }
    const { searchParams } = new URL(req.url)
    const vehicleId = searchParams.get('vehicleId')
    const userIdParam = searchParams.get('userId')
    const onlyOpen = searchParams.get('onlyOpen') === 'true'

    const where: { vehicleId?: string; userId?: string; returnedAt?: null } = {}
    if (vehicleId) where.vehicleId = vehicleId
    if (userIdParam) where.userId = userIdParam
    if (onlyOpen) where.returnedAt = null

    // Personel sadece kendi açık teslimlerini görsün (Admin tümünü görür)
    if (onlyOpen) {
      const current = await getCurrentUser(req)
      if (current && current.role !== 'Admin') {
        where.userId = current.id
      }
    }

    const handovers = await prisma.vehicleHandover.findMany({
      where,
      orderBy: { takenAt: 'desc' },
      take: 100,
      include: {
        vehicle: { select: { id: true, plate: true, brand: true, model: true } },
      },
    })
    return NextResponse.json(handovers)
  } catch (error) {
    console.error('Handovers GET error:', error)
    return NextResponse.json({ error: 'Teslim geçmişi alınamadı' }, { status: 500 })
  }
}

/** Araç al (yeni teslim kaydı). Personel sadece kendisi adına alabilir (Admin başkası adına da alabilir). */
export async function POST(req: NextRequest) {
  try {
    if (!(prisma as { companyVehicle?: unknown }).companyVehicle || !(prisma as { vehicleHandover?: unknown }).vehicleHandover) {
      return NextResponse.json(
        { error: 'Veritabanı modelleri yüklenemedi. Lütfen "npx prisma generate" çalıştırıp sunucuyu yeniden başlatın.' },
        { status: 503 }
      )
    }
    const current = await getCurrentUser(req)
    if (!current) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }

    const body = await req.json()
    const { vehicleId, userId, noteOnTake, kmOnTake } = body as {
      vehicleId?: string
      userId?: string
      noteOnTake?: string
      kmOnTake?: number
    }
    if (!vehicleId || !userId) {
      return NextResponse.json({ error: 'Araç ve personel seçimi zorunludur' }, { status: 400 })
    }

    // Personel sadece kendisi için araç alabilir
    if (current.role !== 'Admin' && userId !== current.id) {
      return NextResponse.json({ error: 'Sadece kendi adınıza araç teslim alabilirsiniz' }, { status: 403 })
    }

    const vehicle = await prisma.companyVehicle.findUnique({ where: { id: vehicleId } })
    if (!vehicle) return NextResponse.json({ error: 'Araç bulunamadı' }, { status: 404 })

    const open = await prisma.vehicleHandover.findFirst({
      where: { vehicleId, returnedAt: null },
    })
    if (open) {
      return NextResponse.json(
        { error: 'Bu araç şu an teslim alınmış durumda. Önce teslim edilmesi gerekir.' },
        { status: 400 }
      )
    }

    const handover = await prisma.vehicleHandover.create({
      data: {
        vehicleId,
        userId,
        noteOnTake: noteOnTake?.trim() || null,
        kmOnTake: kmOnTake != null ? Number(kmOnTake) : null,
      },
      include: {
        vehicle: { select: { id: true, plate: true, brand: true, model: true } },
      },
    })
    return NextResponse.json(handover, { status: 201 })
  } catch (error) {
    console.error('Handovers POST error:', error)
    return NextResponse.json({ error: 'Araç teslim alınamadı' }, { status: 500 })
  }
}
