import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; collectionId: string }> }
) {
  try {
    const { id, collectionId } = await params
    const row = await prisma.rentCollection.findFirst({
      where: { id: collectionId, leaseTrackingId: id },
      include: { leaseTracking: { include: { leaseContract: true } } },
    })
    if (!row) return NextResponse.json({ error: 'Tahsilat satırı bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const paid = Number(body.amount || 0)
    if (!paid || paid <= 0) return NextResponse.json({ error: 'Tutar giriniz' }, { status: 400 })
    const accountId = body.accountId ? String(body.accountId) : row.leaseTracking.leaseContract.accountId
    if (!accountId) return NextResponse.json({ error: 'Kasa/banka hesabı seçiniz' }, { status: 400 })
    const paymentDate = body.paymentDate ? new Date(String(body.paymentDate)) : new Date()
    const method = body.paymentMethod ? String(body.paymentMethod) : row.leaseTracking.leaseContract.paymentMethod || 'HAVALE_EFT'
    const penaltyDailyRate = body.penaltyDailyRate ? Number(body.penaltyDailyRate) : 0
    const description = body.description ? String(body.description) : `Kira tahsilatı ${row.period}`
    const linkedReceiptId = body.linkedReceiptId ? String(body.linkedReceiptId) : null

    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GELIR',
        accountId,
        transactionDate: paymentDate,
        paymentMethod: method,
        cashCariId: row.leaseTracking.tenantCariId,
        netAmount: paid,
        currency: row.currency,
        description,
        status: 'POSTED',
        postedAt: new Date(),
      },
    })

    await prisma.cariLedger.create({
      data: {
        cashCariId: row.leaseTracking.tenantCariId,
        transactionDate: paymentDate,
        docType: 'RENT_PAYMENT',
        docNo: row.leaseTracking.leaseContract.contractNo,
        description: `Kira tahsilatı ${row.period}`,
        debit: 0,
        credit: paid,
      },
    })

    const newPaid = Number(row.paidAmount) + paid
    const remaining = Math.max(0, Number(row.expectedAmount) - newPaid)
    const delayDays = remaining > 0 && paymentDate > row.dueDate ? Math.floor((paymentDate.getTime() - row.dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0
    const penalty = remaining > 0 && penaltyDailyRate > 0 ? Number((remaining * penaltyDailyRate * delayDays).toFixed(2)) : 0
    const status = remaining <= 0 ? 'PAID' : newPaid > 0 ? 'PARTIALLY_PAID' : delayDays > 0 ? 'OVERDUE' : 'EXPECTED'

    const updated = await prisma.rentCollection.update({
      where: { id: collectionId },
      data: {
        paidAmount: newPaid,
        remainingAmount: remaining,
        status,
        lastPaymentDate: paymentDate,
        linkedTransactionId: tx.id,
        linkedReceiptId: linkedReceiptId || row.linkedReceiptId,
        delayDays,
        penaltyAmount: penalty || null,
      },
    })
    return NextResponse.json({ ...updated, expectedAmount: Number(updated.expectedAmount), paidAmount: Number(updated.paidAmount), remainingAmount: Number(updated.remainingAmount), penaltyAmount: updated.penaltyAmount != null ? Number(updated.penaltyAmount) : null, transactionId: tx.id })
  } catch (error) {
    console.error('Rent collection payment error:', error)
    return NextResponse.json({ error: 'Tahsilat kaydı başarısız' }, { status: 500 })
  }
}
