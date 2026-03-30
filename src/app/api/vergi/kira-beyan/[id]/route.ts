import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tek kayıt */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const row = await prisma.kiraGeliriBeyan.findUnique({
      where: { id },
      include: { property: true, kasaHareketleri: { orderBy: { tarih: 'desc' } } },
    })
    if (!row) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...row,
      matrah: Number(row.matrah),
      hesaplananVergi: Number(row.hesaplananVergi),
      kasaHareketleri: row.kasaHareketleri.map((k) => ({ ...k, tutar: Number(k.tutar) })),
    })
  } catch (error) {
    console.error('Kira geliri beyan get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

/** Güncelle (tahakkuk/ödeme tarihi, durum) */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const data: Record<string, unknown> = {}
    if (body.tahakkukTarihi !== undefined) data.tahakkukTarihi = body.tahakkukTarihi ? new Date(body.tahakkukTarihi as string) : null
    if (body.odemeTarihi !== undefined) data.odemeTarihi = body.odemeTarihi ? new Date(body.odemeTarihi as string) : null
    if (body.durum !== undefined) data.durum = body.durum
    if (body.notes !== undefined) data.notes = (body.notes as string) || null
    if (body.matrah !== undefined) data.matrah = Number(body.matrah)
    if (body.hesaplananVergi !== undefined) data.hesaplananVergi = Number(body.hesaplananVergi)

    const row = await prisma.kiraGeliriBeyan.update({
      where: { id },
      data,
      include: { property: true },
    })
    return NextResponse.json({
      ...row,
      matrah: Number(row.matrah),
      hesaplananVergi: Number(row.hesaplananVergi),
    })
  } catch (error) {
    console.error('Kira geliri beyan update error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
