import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** Araç teslim et (iade). Sadece teslimi alan personel veya Admin teslim edebilir. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(prisma as { vehicleHandover?: unknown }).vehicleHandover) {
      return NextResponse.json(
        { error: 'Veritabanı modelleri yüklenemedi. Lütfen "npx prisma generate" çalıştırıp sunucuyu yeniden başlatın.' },
        { status: 503 }
      )
    }
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const currentId = (token?.id ?? token?.sub) as string | undefined
    const isAdmin = token?.role === 'Admin'
    if (!currentId) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }

    const { id } = await params
    const body = await req.json()
    const { noteOnReturn, conditionOnReturn, kmOnReturn, returnPhotoPath } = body as {
      noteOnReturn?: string
      conditionOnReturn?: string
      kmOnReturn?: number
      returnPhotoPath?: string
    }

    const handover = await prisma.vehicleHandover.findUnique({
      where: { id },
      include: { vehicle: true },
    })
    if (!handover) return NextResponse.json({ error: 'Teslim kaydı bulunamadı' }, { status: 404 })
    if (handover.returnedAt) {
      return NextResponse.json({ error: 'Bu araç zaten teslim edilmiş' }, { status: 400 })
    }
    if (!isAdmin && handover.userId !== currentId) {
      return NextResponse.json({ error: 'Sadece kendi teslim aldığınız aracı iade edebilirsiniz' }, { status: 403 })
    }

    const updated = await prisma.vehicleHandover.update({
      where: { id },
      data: {
        returnedAt: new Date(),
        noteOnReturn: noteOnReturn?.trim() || null,
        conditionOnReturn: conditionOnReturn?.trim() || null,
        kmOnReturn: kmOnReturn != null ? Number(kmOnReturn) : null,
        returnPhotoPath: returnPhotoPath?.trim() || null,
      },
      include: {
        vehicle: { select: { id: true, plate: true, brand: true, model: true } },
      },
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Handover PATCH error:', error)
    return NextResponse.json({ error: 'Teslim kaydedilemedi' }, { status: 500 })
  }
}
