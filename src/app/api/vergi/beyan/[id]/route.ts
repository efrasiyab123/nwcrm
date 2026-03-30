import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tek beyan detayı (debts, kasa hareketleri dahil) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const beyan = await prisma.vergiBeyan.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true, address: true, city: true, district: true } },
        customer: true,
        debts: true,
        kasaHareketleri: { orderBy: { tarih: 'desc' } },
      },
    })
    if (!beyan) return NextResponse.json({ error: 'Beyan bulunamadı' }, { status: 404 })

    return NextResponse.json({
      ...beyan,
      beyanBedeli: beyan.beyanBedeli != null ? Number(beyan.beyanBedeli) : null,
      debts: beyan.debts.map((d) => ({ ...d, tutar: Number(d.tutar) })),
      kasaHareketleri: beyan.kasaHareketleri.map((k) => ({ ...k, tutar: Number(k.tutar) })),
    })
  } catch (error) {
    console.error('Beyan get error:', error)
    return NextResponse.json({ error: 'Beyan alınamadı' }, { status: 500 })
  }
}

/** Beyan güncelle */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const allowed = [
      'propertyId', 'customerId', 'binaNumarataj', 'ekbSinifi', 'ekbBelgeNo', 'ekbSonGecerlilik', 'ekbDosyaPath',
      'beyanTuru', 'durum', 'kayitStatusu', 'belediyeAdi', 'sicilNo', 'beyanBedeli', 'beyanTarihi', 'gecerlilikTarihi',
      'hatirlatmaTarihi', 'beyanBelgesiPath', 'bildirimGonderildi', 'muhatapAdi', 'muhatapRol', 'muhatapTelefon', 'muhatapEmail',
      'yetkiAlindi', 'yetkiTarihi', 'yetkiBelgesiPath', 'iletisimLoglari', 'adminNotu',
    ]
    const data: Record<string, unknown> = {}
    for (const key of allowed) {
      if (body[key] === undefined) continue
      if (key === 'propertyId' || key === 'customerId') data[key] = body[key] || null
      else if (['ekbSonGecerlilik', 'beyanTarihi', 'gecerlilikTarihi', 'hatirlatmaTarihi', 'yetkiTarihi'].includes(key))
        data[key] = body[key] ? new Date(body[key] as string) : null
      else if (key === 'beyanBedeli') data[key] = body[key] != null ? Number(body[key]) : null
      else if (key === 'bildirimGonderildi' || key === 'yetkiAlindi') data[key] = Boolean(body[key])
      else data[key] = body[key]
    }

    const beyan = await prisma.vergiBeyan.update({
      where: { id },
      data,
      include: { property: true, customer: true, debts: true, kasaHareketleri: true },
    })
    return NextResponse.json({
      ...beyan,
      beyanBedeli: beyan.beyanBedeli != null ? Number(beyan.beyanBedeli) : null,
      debts: beyan.debts.map((d) => ({ ...d, tutar: Number(d.tutar) })),
      kasaHareketleri: beyan.kasaHareketleri.map((k) => ({ ...k, tutar: Number(k.tutar) })),
    })
  } catch (error) {
    console.error('Beyan update error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
