import { earningBalance } from '@/lib/earning-balance'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Hakediş listesi: personel + dönem bazında aggregate (maaş, prim, masraf, kesinti, ödenen, kalan, durum) */
export async function GET(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { searchParams } = new URL(req.url)
    const periodId = searchParams.get('periodId')
    const statusFilter = searchParams.get('status')
    const paymentPending = searchParams.get('paymentPending') === '1'
    const search = searchParams.get('search')?.trim()

    if (!periodId) return NextResponse.json({ error: 'periodId zorunlu' }, { status: 400 })

    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })

    const year = period.year
    const month = period.month
    const startDate = new Date(Date.UTC(year, month - 1, 1) - 3 * 3600000)
    const endDate = new Date(Date.UTC(year, month, 1) - 3 * 3600000 - 1)

    const payrolls = await prisma.payrollSummary.findMany({
      where: { periodId },
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true, iban: true } }, deductions: true },
    })
    const commissionByUser = await prisma.commissionItem.groupBy({
      by: ['userId'],
      where: { periodId },
      _sum: { amount: true },
    })
    const expenseByUser = await prisma.personnelExpense.findMany({
      where: {
        expenseDate: { gte: startDate, lte: endDate },
        status: 'APPROVED',
      },
      select: { userId: true, amount: true },
    })
    const expenseSum = expenseByUser.reduce((acc, e) => {
      acc[e.userId] = (acc[e.userId] || 0) + Number(e.amount)
      return acc
    }, {} as Record<string, number>)
    const approvals = await prisma.hakedisApproval.findMany({
      where: { periodId },
    })
    const approvalMap = Object.fromEntries(approvals.map((a) => [a.userId, a]))
    const payments = await prisma.cashTransaction.findMany({
      where: { hakedisUserId: { not: null }, hakedisPeriodId: periodId, status: 'POSTED' },
      select: { hakedisUserId: true, netAmount: true },
    })
    const paidByUser = payments.reduce((acc, p) => {
      const uid = p.hakedisUserId!
      acc[uid] = (acc[uid] || 0) + Number(p.netAmount)
      return acc
    }, {} as Record<string, number>)

    const userIds = new Set<string>()
    payrolls.forEach((p) => userIds.add(p.userId))
    commissionByUser.forEach((c) => userIds.add(c.userId))
    Object.keys(expenseSum).forEach((uid) => userIds.add(uid))
    const users = await prisma.user.findMany({
      where: { id: { in: Array.from(userIds) } },
      select: { id: true, firstName: true, lastName: true, email: true, iban: true, isActive: true },
    })
    const userMap = Object.fromEntries(users.map((u) => [u.id, u]))

    type Row = {
      userId: string
      userName: string
      periodId: string
      periodLabel: string
      maasNet: number
      primNet: number
      masrafIade: number
      digerHakedis: number
      toplamHakedis: number
      avansMahsubu: number
      digerKesinti: number
      toplamKesinti: number
      odenecekNet: number
      odenen: number
      kalan: number
      status: string
      iban: string | null
      isActive: boolean
    }

    const rows: Row[] = []
    for (const uid of userIds) {
      if (!isAdmin(actor.role) && uid !== actor.id) continue
      const balance = await earningBalance(prisma, uid, periodId)
      const payroll = payrolls.find((p) => p.userId === uid)
      const prim = commissionByUser.find((c) => c.userId === uid)?._sum?.amount ?? 0
      const masraf = expenseSum[uid] ?? 0
      const maasNet = 0 // PayrollSummary contains the same commission items, not a separate salary.
      const primNet = Number(prim)
      const digerHakedis = 0
      const toplamHakedis = maasNet + primNet + masraf + digerHakedis
      const avansMahsubu = payroll?.deductions.filter((d) => d.type === 'AVANS').reduce((s, d) => s + Number(d.amount), 0) ?? 0
      const digerKesinti = payroll?.deductions.filter((d) => d.type !== 'AVANS').reduce((s, d) => s + Number(d.amount), 0) ?? 0
      const toplamKesinti = (payroll ? Number(payroll.totalDeductions) : 0)
      const odenecekNet = balance.net
      const odenen = balance.paid
      const kalan = Math.max(0, odenecekNet - odenen)
      const approval = approvalMap[uid]
      let status = approval?.status ?? 'DRAFT'
      if (status === 'APPROVED' && odenen >= odenecekNet && odenecekNet > 0) status = 'PAID'
      else if (status === 'APPROVED' && odenen > 0 && kalan > 0) status = 'PARTIALLY_PAID'
      else if (status === 'APPROVED' && kalan === 0 && odenecekNet > 0) status = 'PAID'

      const u = userMap[uid]
      const userName = u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : uid
      if (search && !userName.toLowerCase().includes(search.toLowerCase())) continue
      if (statusFilter && status !== statusFilter) continue
      if (paymentPending && (!['APPROVED', 'PARTIALLY_PAID'].includes(status) || kalan <= 0)) continue

      rows.push({
        userId: uid,
        userName,
        periodId,
        periodLabel: `${year}-${String(month).padStart(2, '0')}`,
        maasNet,
        primNet,
        masrafIade: masraf,
        digerHakedis,
        toplamHakedis,
        avansMahsubu,
        digerKesinti,
        toplamKesinti,
        odenecekNet,
        odenen,
        kalan,
        status,
        iban: u?.iban ?? null,
        isActive: u?.isActive ?? true,
      })
    }
    rows.sort((a, b) => a.userName.localeCompare(b.userName))
    return NextResponse.json(rows)
  } catch (error) {
    console.error('Hakedis list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}
