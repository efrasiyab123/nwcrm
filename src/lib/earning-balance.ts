import type { Prisma } from '@prisma/client'
/** One balance for both payroll and entitlement screens; no repeated commission or deduction. */
export async function earningBalance(db: Prisma.TransactionClient, userId: string, periodId: string) {
  const period = await db.closingPeriod.findUniqueOrThrow({ where: { id: periodId } })
  const start = new Date(Date.UTC(period.year, period.month - 1, 1) - 3 * 3600000),
    end = new Date(Date.UTC(period.year, period.month, 1) - 3 * 3600000)
  const [items, payroll, expenses, payments] = await Promise.all([
    db.commissionItem.findMany({ where: { userId, periodId }, include: { closingRecord: { select: { sourceId: true } } } }),
    db.payrollSummary.findUnique({ where: { periodId_userId: { periodId, userId } } }),
    db.personnelExpense.findMany({ where: { userId, status: 'APPROVED', expenseDate: { gte: start, lt: end } }, select: { amount: true } }),
    db.cashTransaction.findMany({
      where: { status: 'POSTED', OR: [{ hakedisUserId: userId, hakedisPeriodId: periodId }, { payrollSummary: { userId, periodId } }] },
      select: { netAmount: true },
    }),
  ])
  const dealIds = [
    ...new Set(
      items
        .map((i) => i.closingRecord?.sourceId)
        .filter((s): s is string => !!s?.startsWith('crm:'))
        .map((s) => s.slice(4)),
    ),
  ]
  const deals = dealIds.length
    ? await db.crmDeal.findMany({ where: { id: { in: dealIds }, advisorId: userId }, select: { paidToAdvisor: true } })
    : []
  const gross = items.reduce((n, i) => n + Number(i.amount), 0) + expenses.reduce((n, e) => n + Number(e.amount), 0)
  const deductions = Number(payroll?.totalDeductions || 0)
  const net = Math.max(0, Math.round((gross - deductions) * 100) / 100)
  const paid =
    Math.round((payments.reduce((n, p) => n + Number(p.netAmount), 0) + deals.reduce((n, d) => n + Number(d.paidToAdvisor), 0)) * 100) / 100
  return { gross, deductions, net, paid, remaining: Math.max(0, Math.round((net - paid) * 100) / 100), period }
}
