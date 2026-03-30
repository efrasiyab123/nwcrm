import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Liste: filtre beyanYili, usul, durum */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const beyanYili = searchParams.get('beyanYili') ? Number(searchParams.get('beyanYili')) : null
    const usul = searchParams.get('usul')?.trim() || null
    const durum = searchParams.get('durum')?.trim() || null
    const propertyId = searchParams.get('propertyId')?.trim() || null

    const where: Record<string, unknown> = {}
    if (beyanYili != null && !Number.isNaN(beyanYili)) where.beyanYili = beyanYili
    if (usul) where.usul = usul
    if (durum) where.durum = durum
    if (propertyId) where.propertyId = propertyId

    const list = await prisma.kiraGeliriBeyan.findMany({
      where,
      orderBy: [{ beyanYili: 'desc' }, { createdAt: 'desc' }],
      include: {
        property: { select: { id: true, title: true, address: true, city: true } },
        kasaHareketleri: true,
      },
    })

    const serialized = list.map((r) => {
      const kasaBakiye = r.kasaHareketleri.reduce((s, k) => s + (k.hareket === 'IN' ? Number(k.tutar) : -Number(k.tutar)), 0)
      return {
        ...r,
        matrah: Number(r.matrah),
        hesaplananVergi: Number(r.hesaplananVergi),
        kasaBakiye,
      }
    })

    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Kira geliri beyan list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

/** Yeni kira geliri beyanı */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const {
      propertyId,
      beyanYili,
      usul,
      matrah,
      hesaplananVergi,
      tahakkukTarihi,
      odemeTarihi,
      durum,
      notes,
      kasaHareketleri,
    } = body

    if (!propertyId || !beyanYili || !usul) {
      return NextResponse.json({ error: 'Taşınmaz, beyan yılı ve usul zorunludur' }, { status: 400 })
    }

    const yil = Number(beyanYili)
    if (Number.isNaN(yil) || yil < 2000 || yil > 2100) {
      return NextResponse.json({ error: 'Geçerli beyan yılı girin' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: propertyId as string } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })

    const row = await prisma.kiraGeliriBeyan.create({
      data: {
        propertyId: String(propertyId),
        beyanYili: yil,
        usul: usul === 'GERCek' ? 'GERCek' : 'GOTURU',
        matrah: Number(matrah) || 0,
        hesaplananVergi: Number(hesaplananVergi) ?? 0,
        tahakkukTarihi: tahakkukTarihi ? new Date(tahakkukTarihi as string) : null,
        odemeTarihi: odemeTarihi ? new Date(odemeTarihi as string) : null,
        durum: (durum as string) || 'OLUSTURULDU',
        notes: (notes as string) || null,
      },
      include: { property: { select: { id: true, title: true } } },
    })

    const kasaList = Array.isArray(kasaHareketleri)
      ? (kasaHareketleri as { hareket?: string; tutar: number; tarih?: string; aciklama?: string }[])
      : []
    for (const k of kasaList) {
      const tutar = Number(k.tutar)
      if (!tutar || tutar <= 0) continue
      await prisma.kiraGeliriBeyanKasa.create({
        data: {
          kiraBeyanId: row.id,
          hareket: k.hareket === 'OUT' ? 'OUT' : 'IN',
          tutar,
          tarih: k.tarih ? new Date(k.tarih as string) : new Date(),
          aciklama: (k.aciklama as string) || null,
        },
      })
    }

    const withKasa = await prisma.kiraGeliriBeyan.findUnique({
      where: { id: row.id },
      include: { property: true, kasaHareketleri: true },
    })

    return NextResponse.json({
      ...withKasa,
      matrah: withKasa?.matrah != null ? Number(withKasa.matrah) : null,
      hesaplananVergi: withKasa?.hesaplananVergi != null ? Number(withKasa.hesaplananVergi) : null,
      kasaHareketleri: (withKasa?.kasaHareketleri ?? []).map((k) => ({ ...k, tutar: Number(k.tutar) })),
    })
  } catch (error) {
    console.error('Kira geliri beyan create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
