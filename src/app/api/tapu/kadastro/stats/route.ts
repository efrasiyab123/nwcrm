import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

    const [yoluOlmayanParsel, niteligiDegisecek, ifrazSureci, riskliParseller, buAyTamamlanan, toplamMasraf] = await Promise.all([
      prisma.cadastreProcess.count({ where: { yoluVarMi: false } }),
      prisma.cadastreProcess.count({ where: { nitelikSurecBaslatildiMi: true } }),
      prisma.cadastreProcess.count({ where: { islemTuru: 'IFRAZ', status: { in: ['APPLIED', 'UNDER_REVIEW', 'APPROVED'] } } }),
      prisma.cadastreProcess.count({ where: { riskSkoru: { gte: 40 } } }),
      prisma.cadastreProcess.count({ where: { status: 'COMPLETED', updatedAt: { gte: startOfMonth, lte: endOfMonth } } }),
      prisma.cadastreExpense.aggregate({ _sum: { tutar: true } }),
    ])

    return NextResponse.json({
      yoluOlmayanParsel,
      niteligiDegisecek,
      ifrazSureci,
      riskliParseller,
      buAyTamamlanan,
      toplamMasraf: toplamMasraf._sum.tutar != null ? Number(toplamMasraf._sum.tutar) : 0,
    })
  } catch (error) {
    console.error('Kadastro stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
