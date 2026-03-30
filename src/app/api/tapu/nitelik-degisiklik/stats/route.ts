import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dashboard: açık işlemler, bu ay tamamlanan, işlem türü dağılımı, toplam masraf, belge eksik, ortalama tamamlanma süresi */
export async function GET() {
  try {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const openStatuses = ['DRAFT', 'REQUESTED', 'DOCS_PENDING', 'SUBMITTED', 'IN_PROGRESS', 'APPROVED']

    const [acikIslemler, buAyTamamlanan, turDagilimi, toplamMasraf, belgeEksik, completedWithDates] = await Promise.all([
      prisma.propertyAttributeChange.count({ where: { status: { in: openStatuses } } }),
      prisma.propertyAttributeChange.count({
        where: { status: 'COMPLETED', sonucTarihi: { gte: startOfMonth, lte: endOfMonth } },
      }),
      prisma.propertyAttributeChange.groupBy({
        by: ['islemTuru'],
        _count: { id: true },
        where: { status: { not: 'CANCELLED' } },
      }),
      prisma.propertyAttributeChangeExpense.aggregate({
        _sum: { tutar: true },
      }),
      prisma.propertyAttributeChange.count({
        where: {
          status: { in: openStatuses },
          documents: { none: {} },
        },
      }),
      prisma.propertyAttributeChange.findMany({
        where: { status: 'COMPLETED', basvuruTarihi: { not: null }, sonucTarihi: { not: null } },
        select: { basvuruTarihi: true, sonucTarihi: true },
      }),
    ])

    let ortalamaTamamlanmaSuresi: number | null = null
    if (completedWithDates.length > 0) {
      const toplamGun = completedWithDates.reduce((sum, r) => {
        const b = r.basvuruTarihi!
        const s = r.sonucTarihi!
        return sum + Math.round((s.getTime() - b.getTime()) / (1000 * 60 * 60 * 24))
      }, 0)
      ortalamaTamamlanmaSuresi = Math.round((toplamGun / completedWithDates.length) * 10) / 10
    }

    return NextResponse.json({
      acikIslemler,
      buAyTamamlanan,
      turDagilimi: turDagilimi.map((t) => ({ islemTuru: t.islemTuru, count: t._count.id })),
      toplamMasraf: toplamMasraf._sum.tutar != null ? Number(toplamMasraf._sum.tutar) : 0,
      belgeEksik,
      ortalamaTamamlanmaSuresi,
    })
  } catch (error) {
    console.error('Nitelik stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
