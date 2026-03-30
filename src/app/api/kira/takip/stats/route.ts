import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const now = new Date()
    const soon = new Date(now)
    soon.setDate(soon.getDate() + 30)
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const [active, endingSoon, renewalPending, ended, overdueRent, expectedThisMonth, paidThisMonth, overdueTotal, topDelayed] = await Promise.all([
      prisma.leaseTracking.count({ where: { status: 'ACTIVE' } }),
      prisma.leaseTracking.count({ where: { leaseEndDate: { gte: now, lte: soon }, status: 'ACTIVE' } }),
      prisma.leaseTracking.count({ where: { status: 'ENDED', closureCompleted: false } }),
      prisma.leaseTracking.count({ where: { status: 'ENDED' } }),
      prisma.rentCollection.count({ where: { status: 'OVERDUE' } }),
      prisma.rentCollection.aggregate({ _sum: { expectedAmount: true }, where: { dueDate: { gte: thisMonthStart, lte: thisMonthEnd } } }),
      prisma.rentCollection.aggregate({ _sum: { paidAmount: true }, where: { lastPaymentDate: { gte: thisMonthStart, lte: thisMonthEnd } } }),
      prisma.rentCollection.aggregate({ _sum: { remainingAmount: true }, where: { status: 'OVERDUE' } }),
      prisma.rentCollection.findMany({
        where: { status: 'OVERDUE' },
        orderBy: { delayDays: 'desc' },
        take: 5,
        include: { leaseTracking: { include: { tenantCari: { select: { name: true } }, leaseContract: { select: { contractNo: true } } } } },
      }),
    ])
    const exp = Number(expectedThisMonth._sum.expectedAmount || 0)
    const paid = Number(paidThisMonth._sum.paidAmount || 0)
    const tahsilatOrani = exp > 0 ? Math.round((paid / exp) * 1000) / 10 : 0

    return NextResponse.json({
      activeContracts: active,
      endingSoon,
      renewalPending,
      endedContracts: ended,
      overdueRent,
      expectedThisMonth: exp,
      paidThisMonth: paid,
      overdueTotal: Number(overdueTotal._sum.remainingAmount || 0),
      collectionRatePct: tahsilatOrani,
      topDelayedTenants: topDelayed.map((x) => ({
        tenantName: x.leaseTracking?.tenantCari?.name ?? '—',
        contractNo: x.leaseTracking?.leaseContract?.contractNo ?? '—',
        delayDays: x.delayDays,
        remainingAmount: Number(x.remainingAmount),
      })),
    })
  } catch (error) {
    console.error('Kira takip stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
