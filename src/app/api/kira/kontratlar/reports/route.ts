import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

    const [monthlyPaid, overdueCount, propertyCount, activeLeases, avgIncrease, topRent] = await Promise.all([
      prisma.leaseAccrual.aggregate({ _sum: { paidRent: true }, where: { updatedAt: { gte: startOfMonth, lte: endOfMonth } } }),
      prisma.leaseAccrual.count({ where: { status: 'OVERDUE' } }),
      prisma.property.count(),
      prisma.leaseContract.count({ where: { status: 'ACTIVE' } }),
      prisma.leaseContract.aggregate({ _avg: { increaseRate: true }, where: { increaseRate: { not: null }, status: { in: ['ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING'] } } }),
      prisma.leaseContract.findMany({
        where: { status: { in: ['ACTIVE', 'EXPIRING_SOON'] } },
        include: { property: { select: { id: true, title: true } } },
        orderBy: { monthlyRent: 'desc' },
        take: 10,
      }),
    ])

    const bosOran = propertyCount > 0 ? Math.max(0, Math.round(((propertyCount - activeLeases) / propertyCount) * 1000) / 10) : 0
    return NextResponse.json({
      aylikKiraGeliri: monthlyPaid._sum.paidRent != null ? Number(monthlyPaid._sum.paidRent) : 0,
      gecikmeliKiralar: overdueCount,
      bosKalanTasinmazOrani: bosOran,
      ortalamaKiraArtisOrani: avgIncrease._avg.increaseRate != null ? Number(avgIncrease._avg.increaseRate) : 0,
      enYuksekKiraGetirili: topRent.map((x) => ({ id: x.id, propertyId: x.propertyId, propertyTitle: x.property?.title ?? '-', monthlyRent: Number(x.monthlyRent), currency: x.currency })),
    })
  } catch (error) {
    console.error('Lease reports error:', error)
    return NextResponse.json({ error: 'Raporlar alınamadı' }, { status: 500 })
  }
}
