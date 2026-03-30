import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function monthStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

function computeRent(contract: { monthlyRent: number; increaseType: string | null; increaseRate: number | null; increaseApplyDate: Date | null }, m: Date) {
  let amount = Number(contract.monthlyRent)
  if (!contract.increaseApplyDate || !contract.increaseRate) return amount
  if (m < contract.increaseApplyDate) return amount
  const years = Math.floor((m.getTime() - contract.increaseApplyDate.getTime()) / (1000 * 60 * 60 * 24 * 365))
  if (years <= 0) return amount
  return Number((amount * Math.pow(1 + Number(contract.increaseRate) / 100, years)).toFixed(2))
}

async function recalcContract(leaseContractId: string) {
  const contract = await prisma.leaseContract.findUnique({ where: { id: leaseContractId } })
  if (!contract) return
  const rows = await prisma.leaseAccrual.findMany({ where: { leaseContractId } })
  const expected = rows.reduce((s, r) => s + Number(r.expectedRent), 0)
  const paid = rows.reduce((s, r) => s + Number(r.paidRent), 0)
  const remaining = rows.reduce((s, r) => s + Number(r.remainingBalance), 0)
  const overdue = rows.filter((r) => r.status === 'OVERDUE')
  const delayDays = overdue.length ? Math.max(...overdue.map((r) => r.delayDays || 0)) : 0
  await prisma.leaseContract.update({
    where: { id: leaseContractId },
    data: { expectedRent: expected, paidRent: paid, remainingBalance: remaining, delayDays },
  })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const list = await prisma.leaseAccrual.findMany({ where: { leaseContractId: id }, orderBy: { accrualMonth: 'desc' } })
    return NextResponse.json(list.map((r) => ({ ...r, expectedRent: Number(r.expectedRent), paidRent: Number(r.paidRent), remainingBalance: Number(r.remainingBalance) })))
  } catch (error) {
    console.error('Lease accrual list error:', error)
    return NextResponse.json({ error: 'Tahakkuklar alınamadı' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const contract = await prisma.leaseContract.findUnique({ where: { id } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const m = body.month ? new Date(String(body.month)) : new Date()
    const ms = monthStart(new Date(m.getFullYear(), m.getMonth(), 1))
    const day = Math.max(1, Math.min(28, contract.paymentDay || 1))
    const dueDate = new Date(ms.getFullYear(), ms.getMonth(), day)
    const expectedRent = computeRent({
      monthlyRent: Number(contract.monthlyRent),
      increaseType: contract.increaseType,
      increaseRate: contract.increaseRate != null ? Number(contract.increaseRate) : null,
      increaseApplyDate: contract.increaseApplyDate,
    }, ms)

    const existing = await prisma.leaseAccrual.findUnique({ where: { leaseContractId_accrualMonth: { leaseContractId: id, accrualMonth: ms } } })
    if (existing) return NextResponse.json({ error: 'Bu ay için tahakkuk zaten var' }, { status: 400 })

    let incomeTxId: string | null = null
    if (contract.accountId) {
      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GELIR',
          accountId: contract.accountId,
          transactionDate: dueDate,
          paymentMethod: contract.paymentMethod || 'HAVALE_EFT',
          cashCariId: contract.tenantCariId,
          netAmount: expectedRent,
          currency: contract.currency,
          description: `Kira tahakkuku ${contract.contractNo} ${ms.getFullYear()}-${String(ms.getMonth() + 1).padStart(2, '0')}`,
          status: 'POSTED',
          postedAt: new Date(),
        },
      })
      incomeTxId = tx.id
    }

    const accrual = await prisma.leaseAccrual.create({
      data: {
        leaseContractId: id,
        accrualMonth: ms,
        dueDate,
        expectedRent,
        paidRent: 0,
        remainingBalance: expectedRent,
        delayDays: 0,
        status: 'OPEN',
        tenantCariId: contract.tenantCariId,
        incomeTxId,
        accountId: contract.accountId,
      },
    })

    if (contract.tenantCariId) {
      await prisma.cariLedger.create({
        data: {
          cashCariId: contract.tenantCariId,
          transactionDate: dueDate,
          docType: 'RENT_ACCRUAL',
          docNo: contract.contractNo,
          description: `Kira tahakkuku ${ms.getFullYear()}-${String(ms.getMonth() + 1).padStart(2, '0')}`,
          debit: expectedRent,
          credit: 0,
        },
      })
    }

    await recalcContract(id)
    return NextResponse.json({ ...accrual, expectedRent: Number(accrual.expectedRent), paidRent: Number(accrual.paidRent), remainingBalance: Number(accrual.remainingBalance) }, { status: 201 })
  } catch (error) {
    console.error('Lease accrual create error:', error)
    return NextResponse.json({ error: 'Tahakkuk oluşturulamadı' }, { status: 500 })
  }
}
