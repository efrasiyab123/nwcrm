import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dashboard: açık dosyalar, bu yıl tamamlanan, vergi toplamı, belge eksik, ortalama süre */
export async function GET() {
  try {
    const now = new Date()
    const startOfYear = new Date(now.getFullYear(), 0, 1)
    const endOfYear = new Date(now.getFullYear(), 11, 31, 23, 59, 59)
    const openStatuses = ['DRAFT', 'DEATH_RECORDED', 'VERASET_PENDING', 'VERASET_COMPLETED', 'TAX_DECLARED', 'TAX_PAID', 'TAPU_PENDING']

    const [acikDosya, buYilTamamlanan, vergiToplam, belgeEksik, completedWithDates] = await Promise.all([
      prisma.inheritance.count({ where: { status: { in: openStatuses } } }),
      prisma.inheritance.count({
        where: { status: 'COMPLETED', tapuTamamlanmaTarihi: { gte: startOfYear, lte: endOfYear } },
      }),
      prisma.inheritance.aggregate({
        _sum: { vergiTahakkuk: true },
        where: { status: { not: 'CANCELLED' } },
      }),
      prisma.inheritance.count({
        where: {
          status: { in: openStatuses },
          documents: { none: {} },
        },
      }),
      prisma.inheritance.findMany({
        where: { status: 'COMPLETED', processStartDate: { not: null }, tapuTamamlanmaTarihi: { not: null } },
        select: { processStartDate: true, tapuTamamlanmaTarihi: true },
      }),
    ])

    let ortalamaSure: number | null = null
    if (completedWithDates.length > 0) {
      const toplamGun = completedWithDates.reduce((sum, r) => {
        const b = r.processStartDate!
        const s = r.tapuTamamlanmaTarihi!
        return sum + Math.round((s.getTime() - b.getTime()) / (1000 * 60 * 60 * 24))
      }, 0)
      ortalamaSure = Math.round((toplamGun / completedWithDates.length) * 10) / 10
    }

    return NextResponse.json({
      acikDosya,
      buYilTamamlanan,
      vergiToplam: vergiToplam._sum.vergiTahakkuk != null ? Number(vergiToplam._sum.vergiTahakkuk) : 0,
      belgeEksik,
      ortalamaSure,
    })
  } catch (error) {
    console.error('Miras intikal stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
