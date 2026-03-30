import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const contract = await prisma.leaseContract.findUnique({ where: { id } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })
    if (!contract.accountId) return NextResponse.json({ error: 'Sözleşmede banka/kasa hesabı yok' }, { status: 400 })

    const body = await req.json().catch(() => ({}))
    const refund = Number(body.depositRefundAmount ?? contract.depositRefundAmount ?? 0)
    const deduction = Number(body.depositDeductionAmount ?? contract.depositDeductionAmount ?? 0)
    const txDate = body.transactionDate ? new Date(String(body.transactionDate)) : new Date()

    let refundTxId: string | null = contract.depositRefundTxId
    let deductionTxId: string | null = contract.depositDeductionTxId

    if (refund > 0 && !refundTxId) {
      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GIDER',
          accountId: contract.accountId,
          transactionDate: txDate,
          paymentMethod: contract.paymentMethod || 'HAVALE_EFT',
          cashCariId: contract.tenantCariId,
          netAmount: refund,
          currency: contract.currency,
          description: `Depozito iadesi ${contract.contractNo}`,
          status: 'POSTED',
          postedAt: new Date(),
        },
      })
      refundTxId = tx.id
    }

    if (deduction > 0 && !deductionTxId) {
      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GELIR',
          accountId: contract.accountId,
          transactionDate: txDate,
          paymentMethod: contract.paymentMethod || 'HAVALE_EFT',
          cashCariId: contract.tenantCariId,
          netAmount: deduction,
          currency: contract.currency,
          description: `Depozito kesinti geliri ${contract.contractNo}`,
          status: 'POSTED',
          postedAt: new Date(),
        },
      })
      deductionTxId = tx.id
    }

    const updated = await prisma.leaseContract.update({
      where: { id },
      data: {
        status: 'TERMINATED',
        depositRefundAmount: refund > 0 ? refund : contract.depositRefundAmount,
        depositDeductionAmount: deduction > 0 ? deduction : contract.depositDeductionAmount,
        depositRefundDate: txDate,
        depositRefundTxId: refundTxId,
        depositDeductionTxId: deductionTxId,
      },
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Lease termination finance error:', error)
    return NextResponse.json({ error: 'Fesih finans işlemi başarısız' }, { status: 500 })
  }
}
