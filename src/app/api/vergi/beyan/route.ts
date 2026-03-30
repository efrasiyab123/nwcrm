import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Beyan listesi: filtreler (propertyId, customerId, beyanTuru, durum, kayitStatusu, search), sayfalama */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const customerId = searchParams.get('customerId')
    const beyanTuru = searchParams.get('beyanTuru')
    const durum = searchParams.get('durum')
    const kayitStatusu = searchParams.get('kayitStatusu')
    const search = searchParams.get('search')?.trim()
    const limit = Math.min(Number(searchParams.get('limit')) || 100, 200)
    const offset = Number(searchParams.get('offset')) || 0

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (customerId) where.customerId = customerId
    if (beyanTuru) where.beyanTuru = beyanTuru
    if (durum) where.durum = durum
    if (kayitStatusu) where.kayitStatusu = kayitStatusu
    if (search) {
      where.OR = [
        { binaNumarataj: { contains: search, mode: 'insensitive' } },
        { ekbBelgeNo: { contains: search, mode: 'insensitive' } },
        { belediyeAdi: { contains: search, mode: 'insensitive' } },
        { sicilNo: { contains: search, mode: 'insensitive' } },
        { muhatapAdi: { contains: search, mode: 'insensitive' } },
        { muhatapEmail: { contains: search, mode: 'insensitive' } },
        { property: { title: { contains: search, mode: 'insensitive' } } },
        { customer: { adSoyad: { contains: search, mode: 'insensitive' } } },
        { customer: { firmaAdi: { contains: search, mode: 'insensitive' } } },
      ]
    }

    const [list, total] = await Promise.all([
      prisma.vergiBeyan.findMany({
        where,
        orderBy: [{ beyanTarihi: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
        include: {
          property: { select: { id: true, title: true, address: true } },
          customer: { select: { id: true, adSoyad: true, firmaAdi: true, telefon: true, email: true } },
          debts: true,
          kasaHareketleri: true,
        },
      }),
      prisma.vergiBeyan.count({ where }),
    ])

    const serialized = list.map((b) => {
      const kasaBakiye = b.kasaHareketleri.reduce((s, k) => s + (k.hareket === 'IN' ? Number(k.tutar) : -Number(k.tutar)), 0)
      return {
        ...b,
        beyanBedeli: b.beyanBedeli != null ? Number(b.beyanBedeli) : null,
        kasaBakiye,
        debts: b.debts.map((d) => ({
          ...d,
          tutar: Number(d.tutar),
        })),
      }
    })

    return NextResponse.json({ list: serialized, total })
  } catch (error) {
    console.error('Beyan list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

/** Yeni beyan oluştur */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const {
      propertyId,
      customerId,
      binaNumarataj,
      ekbSinifi,
      ekbBelgeNo,
      ekbSonGecerlilik,
      ekbDosyaPath,
      beyanTuru,
      durum,
      kayitStatusu,
      belediyeAdi,
      sicilNo,
      beyanBedeli,
      beyanTarihi,
      gecerlilikTarihi,
      hatirlatmaTarihi,
      beyanBelgesiPath,
      bildirimGonderildi,
      muhatapAdi,
      muhatapRol,
      muhatapTelefon,
      muhatapEmail,
      yetkiAlindi,
      yetkiTarihi,
      yetkiBelgesiPath,
      iletisimLoglari,
      adminNotu,
      debts,
      kasaHareketleri,
    } = body

    const beyan = await prisma.vergiBeyan.create({
      data: {
        propertyId: propertyId as string || undefined,
        customerId: customerId as string || undefined,
        binaNumarataj: (binaNumarataj as string) || undefined,
        ekbSinifi: (ekbSinifi as string) || undefined,
        ekbBelgeNo: (ekbBelgeNo as string) || undefined,
        ekbSonGecerlilik: ekbSonGecerlilik ? new Date(ekbSonGecerlilik as string) : undefined,
        ekbDosyaPath: (ekbDosyaPath as string) || undefined,
        beyanTuru: (beyanTuru as string) || 'Satis',
        durum: (durum as string) || 'Yeni',
        kayitStatusu: (kayitStatusu as string) || 'Aktif',
        belediyeAdi: (belediyeAdi as string) || undefined,
        sicilNo: (sicilNo as string) || undefined,
        beyanBedeli: beyanBedeli != null ? Number(beyanBedeli) : undefined,
        beyanTarihi: beyanTarihi ? new Date(beyanTarihi as string) : undefined,
        gecerlilikTarihi: gecerlilikTarihi ? new Date(gecerlilikTarihi as string) : undefined,
        hatirlatmaTarihi: hatirlatmaTarihi ? new Date(hatirlatmaTarihi as string) : undefined,
        beyanBelgesiPath: (beyanBelgesiPath as string) || undefined,
        bildirimGonderildi: Boolean(bildirimGonderildi),
        muhatapAdi: (muhatapAdi as string) || undefined,
        muhatapRol: (muhatapRol as string) || undefined,
        muhatapTelefon: (muhatapTelefon as string) || undefined,
        muhatapEmail: (muhatapEmail as string) || undefined,
        yetkiAlindi: Boolean(yetkiAlindi),
        yetkiTarihi: yetkiTarihi ? new Date(yetkiTarihi as string) : undefined,
        yetkiBelgesiPath: (yetkiBelgesiPath as string) || undefined,
        iletisimLoglari: (iletisimLoglari as string) || undefined,
        adminNotu: (adminNotu as string) || undefined,
      },
      include: { property: { select: { id: true, title: true } }, customer: { select: { id: true, adSoyad: true, firmaAdi: true } } },
    })

    const debtList = Array.isArray(debts) ? debts as { tur?: string; turAciklama?: string; tutar: number; sonOdemeTarihi?: string; odendi?: boolean; makbuzPath?: string }[] : []
    for (const d of debtList) {
      await prisma.vergiBeyanDebt.create({
        data: {
          beyanId: beyan.id,
          tur: (d.tur as string) || 'Emlak Vergisi',
          turAciklama: (d.turAciklama as string) || undefined,
          tutar: Number(d.tutar),
          sonOdemeTarihi: d.sonOdemeTarihi ? new Date(d.sonOdemeTarihi) : undefined,
          odendi: Boolean(d.odendi),
          makbuzPath: (d.makbuzPath as string) || undefined,
        },
      })
    }

    const kasaList = Array.isArray(kasaHareketleri)
      ? (kasaHareketleri as { hareket?: string; tutar: number; tarih?: string; aciklama?: string }[])
      : []
    for (const k of kasaList) {
      const tutar = Number(k.tutar)
      if (!tutar || tutar <= 0) continue
      await prisma.vergiBeyanKasa.create({
        data: {
          beyanId: beyan.id,
          hareket: k.hareket === 'OUT' ? 'OUT' : 'IN',
          tutar,
          tarih: k.tarih ? new Date(k.tarih) : new Date(),
          aciklama: (k.aciklama as string) || null,
        },
      })
    }

    const withDebts = await prisma.vergiBeyan.findUnique({
      where: { id: beyan.id },
      include: { property: true, customer: true, debts: true, kasaHareketleri: true },
    })

    return NextResponse.json({
      ...withDebts,
      beyanBedeli: withDebts?.beyanBedeli != null ? Number(withDebts.beyanBedeli) : null,
      debts: (withDebts?.debts ?? []).map((d) => ({ ...d, tutar: Number(d.tutar) })),
      kasaHareketleri: (withDebts?.kasaHareketleri ?? []).map((k) => ({ ...k, tutar: Number(k.tutar) })),
    })
  } catch (error) {
    console.error('Beyan create error:', error)
    return NextResponse.json({ error: 'Beyan oluşturulamadı' }, { status: 500 })
  }
}
