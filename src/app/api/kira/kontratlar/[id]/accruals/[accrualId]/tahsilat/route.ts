import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

async function recalcContract(leaseContractId: string) {
  const rows = await prisma.leaseAccrual.findMany({ where: { leaseContractId } })
  const expected = rows.reduce((s, r) => s + Number(r.expectedRent), 0)
  const paid = rows.reduce((s, r) => s + Number(r.paidRent), 0)
  const remaining = rows.reduce((s, r) => s + Number(r.remainingBalance), 0)
  const overdue = rows.filter((r) => r.status === 'OVERDUE')
  const delayDays = overdue.length ? Math.max(...overdue.map((r) => r.delayDays || 0)) : 0
  await prisma.leaseContract.update({ where: { id: leaseContractId }, data: { expectedRent: expected, paidRent: paid, remainingBalance: remaining, delayDays } })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; accrualId: string }> }
) {
  try {
    const { id, accrualId } = await params
    const accrual = await prisma.leaseAccrual.findFirst({ where: { id: accrualId, leaseContractId: id }, include: { leaseContract: true } })
    if (!accrual) return NextResponse.json({ error: 'Tahakkuk bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const paidAmount = Number(body.paidAmount || 0)
    if (!paidAmount || paidAmount <= 0) return NextResponse.json({ error: 'Tahsilat tutarı giriniz' }, { status: 400 })
    const accountId = body.accountId ? String(body.accountId) : accrual.accountId || accrual.leaseContract.accountId
    if (!accountId) return NextResponse.json({ error: 'Kasa/banka hesabı seçiniz' }, { status: 400 })
    const paymentDate = body.paymentDate ? new Date(String(body.paymentDate)) : new Date()
    const method = body.paymentMethod ? String(body.paymentMethod) : accrual.leaseContract.paymentMethod || 'HAVALE_EFT'

    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GELIR',
        accountId,
        transactionDate: paymentDate,
        paymentMethod: method,
        cashCariId: accrual.tenantCariId || accrual.leaseContract.tenantCariId,
        netAmount: paidAmount,
        currency: accrual.leaseContract.currency,
        description: `Kira tahsilatı ${accrual.leaseContract.contractNo}`,
        status: 'POSTED',
        postedAt: new Date(),
      },
    })

    const newPaid = Number(accrual.paidRent) + paidAmount
    const remaining = Math.max(0, Number(accrual.expectedRent) - newPaid)
    const today = new Date()
    const delayDays = remaining > 0 && today > accrual.dueDate ? Math.floor((today.getTime() - accrual.dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0
    const status = remaining <= 0 ? 'PAID' : newPaid > 0 ? 'PARTIAL' : delayDays > 0 ? 'OVERDUE' : 'OPEN'

    const updated = await prisma.leaseAccrual.update({
      where: { id: accrualId },
      data: { paidRent: newPaid, remainingBalance: remaining, delayDays, status, paymentTxId: tx.id, accountId },
    })
    if (accrual.tenantCariId || accrual.leaseContract.tenantCariId) {
      await prisma.cariLedger.create({
        data: {
          cashCariId: accrual.tenantCariId || accrual.leaseContract.tenantCariId,
          transactionDate: paymentDate,
          docType: 'RENT_COLLECTION',
          docNo: accrual.leaseContract.contractNo,
          description: `Kira tahsilatı`,
          debit: 0,
          credit: paidAmount,
        },
      })
    }
    await recalcContract(id)
    return NextResponse.json({ ...updated, expectedRent: Number(updated.expectedRent), paidRent: Number(updated.paidRent), remainingBalance: Number(updated.remainingBalance), transactionId: tx.id })
  } catch (error) {
    console.error('Lease tahsilat error:', error)
    return NextResponse.json({ error: 'Tahsilat işlenemedi' }, { status: 500 })
  }
}
