import { earningBalance } from '@/lib/earning-balance'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Personel hakediş detayı: maaş kalemleri, prim, masraf, kesintiler, ödeme geçmişi */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get('userId')
    const periodId = searchParams.get('periodId')
    if (!userId || !periodId) return NextResponse.json({ error: 'userId ve periodId zorunlu' }, { status: 400 })

    const actor = await currentAccess(req)
    if (!actor || (!isAdmin(actor.role) && actor.id !== userId)) return NextResponse.json({ error: 'Kazanç erişimi yok' }, { status: 403 })
    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, firstName: true, lastName: true, email: true, iban: true, isActive: true },
    })
    if (!user) return NextResponse.json({ error: 'Personel bulunamadı' }, { status: 404 })

    const year = period.year
    const month = period.month
    const startDate = new Date(Date.UTC(year, month - 1, 1) - 3 * 3600000)
    const endDate = new Date(Date.UTC(year, month, 1) - 3 * 3600000 - 1)

    const payroll = await prisma.payrollSummary.findUnique({
      where: { periodId_userId: { periodId, userId } },
      include: { deductions: true },
    })
    const commissionItems = await prisma.commissionItem.findMany({
      where: { userId, periodId },
      include: { rule: { select: { name: true } }, closingRecord: { select: { sourceType: true, saleAmount: true, commissionAmount: true } } },
    })
    const expenses = await prisma.personnelExpense.findMany({
      where: { userId, expenseDate: { gte: startDate, lte: endDate }, status: 'APPROVED' },
      include: { category: true, subcategory: true },
    })
    const payments = await prisma.cashTransaction.findMany({
      where: { status: 'POSTED', OR: [{ hakedisUserId: userId, hakedisPeriodId: periodId }, { payrollSummary: { userId, periodId } }] },
      include: { account: true },
      orderBy: { transactionDate: 'desc' },
    })
    const approval = await prisma.hakedisApproval.findUnique({
      where: { userId_periodId: { userId, periodId } },
    })

    const maasNet = 0 // Commission payroll is already included in primToplam.
    const primToplam = commissionItems.reduce((s, c) => s + Number(c.amount), 0)
    const masrafToplam = expenses.reduce((s, e) => s + Number(e.amount), 0)
    const toplamHakedis = maasNet + primToplam + masrafToplam
    const toplamKesinti = payroll ? Number(payroll.totalDeductions) : 0
    const balance = await earningBalance(prisma, userId, periodId)
    const net = balance.net
    const odenen = balance.paid
    const kalan = Math.max(0, net - odenen)

    return NextResponse.json({
      user: { id: user.id, name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email, email: user.email, iban: user.iban, isActive: user.isActive },
      period: { id: periodId, label: `${year}-${String(month).padStart(2, '0')}` },
      summary: { toplamHakedis, toplamKesinti, net, odenen, kalan },
      approval: approval ? { status: approval.status, approvedAt: approval.approvedAt, approvedBy: approval.approvedBy } : null,
      maas: payroll ? { totalBrut: Number(payroll.totalBrut), totalDeductions: Number(payroll.totalDeductions), payableNet: Number(payroll.payableNet), deductions: payroll.deductions.map((d) => ({ type: d.type, amount: Number(d.amount), description: d.description })) } : null,
      prim: commissionItems.map((c) => ({ id: c.id, ruleName: c.ruleName || c.rule.name, matrahAmount: Number(c.matrahAmount), amount: Number(c.amount), closingRecord: c.closingRecord })),
      masraf: expenses.map((e) => ({ id: e.id, expenseDate: e.expenseDate, category: e.category.name, amount: Number(e.amount), status: e.status })),
      odemeGecmisi: payments.map((p) => ({ id: p.id, transactionDate: p.transactionDate, accountName: p.account.name, netAmount: Number(p.netAmount), paymentMethod: p.paymentMethod, description: p.description })),
    })
  } catch (error) {
    console.error('Hakedis detail error:', error)
    return NextResponse.json({ error: 'Detay alınamadı' }, { status: 500 })
  }
}
