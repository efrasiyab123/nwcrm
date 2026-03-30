import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Şirket araçlarını listele (aktif teslim bilgisi ile) */
export async function GET() {
  try {
    if (!(prisma as { companyVehicle?: unknown }).companyVehicle) {
      return NextResponse.json(
        { error: 'Veritabanı modelleri yüklenemedi. Lütfen "npx prisma generate" çalıştırıp sunucuyu yeniden başlatın.' },
        { status: 503 }
      )
    }
    const vehicles = await prisma.companyVehicle.findMany({
      orderBy: { plate: 'asc' },
      include: {
        handovers: {
          where: { returnedAt: null },
          orderBy: { takenAt: 'desc' },
          take: 1,
        },
      },
    })
    return NextResponse.json(vehicles)
  } catch (error) {
    console.error('Vehicles GET error:', error)
    return NextResponse.json({ error: 'Araç listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni şirket aracı ekle */
export async function POST(req: NextRequest) {
  try {
    if (!(prisma as { companyVehicle?: unknown }).companyVehicle) {
      return NextResponse.json(
        { error: 'Veritabanı modelleri yüklenemedi. Lütfen "npx prisma generate" çalıştırıp sunucuyu yeniden başlatın.' },
        { status: 503 }
      )
    }
    const body = await req.json()
    const { plate, brand, model, description } = body as {
      plate?: string
      brand?: string
      model?: string
      description?: string
    }
    if (!plate || typeof plate !== 'string' || !plate.trim()) {
      return NextResponse.json({ error: 'Plaka zorunludur' }, { status: 400 })
    }
    const plateTrim = plate.trim()
    const existing = await prisma.companyVehicle.findFirst({
      where: { plate: plateTrim },
    })
    if (existing) {
      return NextResponse.json({ error: 'Bu plaka zaten kayıtlı' }, { status: 400 })
    }
    const vehicle = await prisma.companyVehicle.create({
      data: {
        plate: plateTrim,
        brand: brand?.trim() || null,
        model: model?.trim() || null,
        description: description?.trim() || null,
      },
    })
    return NextResponse.json(vehicle, { status: 201 })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Araç eklenemedi'
    console.error('Vehicles POST error:', error)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
