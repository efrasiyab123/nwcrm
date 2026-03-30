import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Aciliyet (hatırlatma yaklaşan), ödemesi yaklaşan borçlar, bu hafta ödenmesi gereken toplam */
export async function GET(req: NextRequest) {
  try {
    const now = new Date()
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() - now.getDay())
    startOfWeek.setHours(0, 0, 0, 0)
    const endOfWeek = new Date(startOfWeek)
    endOfWeek.setDate(startOfWeek.getDate() + 6)
    endOfWeek.setHours(23, 59, 59, 999)

    const sevenDaysFromNow = new Date(now)
    sevenDaysFromNow.setDate(now.getDate() + 7)

    const [aciliyetCount, buHaftaBorclar, toplamBuHafta] = await Promise.all([
      prisma.vergiBeyan.count({
        where: {
          hatirlatmaTarihi: { not: null, lte: sevenDaysFromNow, gte: now },
          kayitStatusu: 'Aktif',
        },
      }),
      prisma.vergiBeyanDebt.findMany({
        where: {
          odendi: false,
          sonOdemeTarihi: { not: null, gte: startOfWeek, lte: endOfWeek },
        },
        include: {
          beyan: {
            include: {
              property: { select: { title: true } },
              customer: { select: { adSoyad: true, firmaAdi: true } },
            },
          },
        },
        orderBy: { sonOdemeTarihi: 'asc' },
      }),
      prisma.vergiBeyanDebt.aggregate({
        where: {
          odendi: false,
          sonOdemeTarihi: { not: null, gte: startOfWeek, lte: endOfWeek },
        },
        _sum: { tutar: true },
      }),
    ])

    const onumesiYaklasan = await prisma.vergiBeyanDebt.findMany({
      where: {
        odendi: false,
        sonOdemeTarihi: { not: null, gte: now, lte: sevenDaysFromNow },
      },
      include: {
        beyan: {
          include: {
            property: { select: { title: true } },
            customer: { select: { adSoyad: true, firmaAdi: true } },
          },
        },
      },
      orderBy: { sonOdemeTarihi: 'asc' },
      take: 20,
    })

    return NextResponse.json({
      aciliyetCount,
      buHaftaBorclar: buHaftaBorclar.map((d) => ({
        id: d.id,
        tur: d.tur,
        tutar: Number(d.tutar),
        sonOdemeTarihi: d.sonOdemeTarihi?.toISOString?.() ?? null,
        beyanId: d.beyanId,
        propertyTitle: d.beyan.property?.title,
        customerName: d.beyan.customer?.adSoyad || d.beyan.customer?.firmaAdi,
      })),
      buHaftaToplam: toplamBuHafta._sum.tutar != null ? Number(toplamBuHafta._sum.tutar) : 0,
      onumesiYaklasan: onumesiYaklasan.map((d) => ({
        id: d.id,
        tur: d.tur,
        tutar: Number(d.tutar),
        sonOdemeTarihi: d.sonOdemeTarihi?.toISOString?.() ?? null,
        beyanId: d.beyanId,
        propertyTitle: d.beyan.property?.title,
        customerName: d.beyan.customer?.adSoyad || d.beyan.customer?.firmaAdi,
      })),
    })
  } catch (error) {
    console.error('Beyan ozet error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
