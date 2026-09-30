import { earningBalance } from '@/lib/earning-balance'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Hakediş dashboard: dönem bazında toplam hakediş, kesinti, ödenecek net, ödenen, kalan, onay bekleyen, ödeme bekleyen sayı */
export async function GET(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { searchParams } = new URL(req.url)
    const periodId = searchParams.get('periodId')
    if (!periodId) return NextResponse.json({ error: 'periodId zorunlu' }, { status: 400 })

    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })

    const year = period.year
    const month = period.month
    const startDate = new Date(Date.UTC(year, month - 1, 1) - 3 * 3600000)
    const endDate = new Date(Date.UTC(year, month, 1) - 3 * 3600000 - 1)

    const payrolls = await prisma.payrollSummary.findMany({ where: { periodId } })
    const commissionSums = await prisma.commissionItem.groupBy({
      by: ['userId'],
      where: { periodId },
      _sum: { amount: true },
    })
    const expenses = await prisma.personnelExpense.findMany({
      where: { expenseDate: { gte: startDate, lte: endDate }, status: 'APPROVED' },
      select: { userId: true, amount: true },
    })
    const expenseByUser = expenses.reduce((acc, e) => {
      acc[e.userId] = (acc[e.userId] || 0) + Number(e.amount)
      return acc
    }, {} as Record<string, number>)
    const approvals = await prisma.hakedisApproval.findMany({ where: { periodId } })
    const payments = await prisma.cashTransaction.findMany({
      where: { hakedisPeriodId: periodId, status: 'POSTED' },
      select: { hakedisUserId: true, netAmount: true },
    })
    const paidByUser = payments.reduce((acc, p) => {
      const uid = p.hakedisUserId!
      acc[uid] = (acc[uid] || 0) + Number(p.netAmount)
      return acc
    }, {} as Record<string, number>)

    const userIds = new Set<string>()
    payrolls.forEach((p) => userIds.add(p.userId))
    commissionSums.forEach((c) => userIds.add(c.userId))
    Object.keys(expenseByUser).forEach((uid) => userIds.add(uid))

    let toplamHakedis = 0
    let toplamKesinti = 0
    let toplamOdenecekNet = 0
    let toplamOdenen = 0
    let onayBekleyen = 0
    let odemeBekleyen = 0

    for (const uid of userIds) {
      if (!isAdmin(actor.role) && uid !== actor.id) continue
      const balance = await earningBalance(prisma, uid, periodId)
      const payroll = payrolls.find((p) => p.userId === uid)
      const prim = commissionSums.find((c) => c.userId === uid)?._sum?.amount ?? 0
      const masraf = expenseByUser[uid] ?? 0
      const maasNet = 0 // PayrollSummary contains the same commission items, not a separate salary.
      const hakedis = Number(prim) + masraf
      const kesinti = payroll ? Number(payroll.totalDeductions) : 0
      const net = balance.net
      const paid = balance.paid
      const kalan = Math.max(0, net - paid)
      toplamHakedis += hakedis
      toplamKesinti += kesinti
      toplamOdenecekNet += net
      toplamOdenen += paid
      const approval = approvals.find((a) => a.userId === uid)
      if (approval?.status === 'PENDING_APPROVAL') onayBekleyen++
      if (approval?.status === 'APPROVED' && kalan > 0) odemeBekleyen++
    }

    return NextResponse.json({
      periodId,
      periodLabel: `${year}-${String(month).padStart(2, '0')}`,
      buDonemToplamHakedis: toplamHakedis,
      buDonemToplamKesinti: toplamKesinti,
      buDonemOdenecekNet: toplamOdenecekNet,
      odenen: toplamOdenen,
      kalanBorc: toplamOdenecekNet - toplamOdenen,
      onayBekleyenKalem: onayBekleyen,
      odemeBekleyenPersonel: odemeBekleyen,
    })
  } catch (error) {
    console.error('Hakedis summary error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
