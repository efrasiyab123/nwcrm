import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

    const [
      thisMonthNotices,
      delayedTenants,
      collected,
      legalStarted,
      byType,
      recurringTenantsRaw,
      avgPaymentRows,
      openRisks,
    ] = await Promise.all([
      prisma.notaryProcess.count({ where: { noticeDate: { gte: monthStart, lte: monthEnd } } }),
      prisma.rentCollection.count({ where: { status: 'OVERDUE' } }),
      prisma.notaryProcess.aggregate({ _sum: { collectedAmount: true, debtAmount: true }, where: { status: { in: ['PAYMENT_RECEIVED', 'CLOSED'] } } }),
      prisma.notaryProcess.count({ where: { status: 'LEGAL_PROCESS_STARTED' } }),
      prisma.notaryProcess.groupBy({ by: ['processType'], _count: { _all: true } }),
      prisma.notaryProcess.groupBy({ by: ['tenantCariId'], _count: { _all: true }, orderBy: { _count: { tenantCariId: 'desc' } }, take: 10 }),
      prisma.notaryProcess.findMany({
        where: { paymentReceivedAt: { not: null }, periodStartDate: { not: null } },
        select: { paymentReceivedAt: true, periodStartDate: true },
      }),
      prisma.notaryProcess.count({ where: { status: { in: ['SENT', 'DELIVERED', 'RETURNED', 'READY_FOR_NOTARY', 'LEGAL_PROCESS_STARTED'] } } }),
    ])

    const debt = Number(collected._sum.debtAmount || 0)
    const paid = Number(collected._sum.collectedAmount || 0)
    const collectionRate = debt > 0 ? Math.round((paid / debt) * 1000) / 10 : 0

    const avgPaymentDays = avgPaymentRows.length
      ? Math.round(avgPaymentRows.reduce((acc, x) => {
          const start = x.periodStartDate?.getTime() || 0
          const end = x.paymentReceivedAt?.getTime() || 0
          if (!start || !end || end < start) return acc
          return acc + ((end - start) / (1000 * 60 * 60 * 24))
        }, 0) / avgPaymentRows.length)
      : 0

    const tenantIds = recurringTenantsRaw.map((x) => x.tenantCariId)
    const tenants = tenantIds.length
      ? await prisma.cashCari.findMany({ where: { id: { in: tenantIds } }, select: { id: true, name: true } })
      : []
    const tenantMap = new Map(tenants.map((x) => [x.id, x.name]))

    return NextResponse.json({
      thisMonthNotices,
      delayedTenants,
      postNoticeCollectionRate: collectionRate,
      legalStartedCount: legalStarted,
      openRiskFiles: openRisks,
      avgPaymentDays,
      byType: byType.map((x) => ({ processType: x.processType, count: x._count._all })),
      recurringTenants: recurringTenantsRaw.map((x) => ({
        tenantCariId: x.tenantCariId,
        tenantName: tenantMap.get(x.tenantCariId) || '—',
        count: x._count._all,
      })),
    })
  } catch (error) {
    console.error('Notary stats error:', error)
    return NextResponse.json({ error: 'Noter istatistikleri alınamadı' }, { status: 500 })
  }
}
