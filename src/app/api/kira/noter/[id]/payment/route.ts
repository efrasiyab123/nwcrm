import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const accountId = body.accountId ? String(body.accountId) : null
    const collectedAmount = Number(body.collectedAmount || 0)
    const penaltyAmount = Number(body.penaltyAmount || 0)
    if (!accountId) return NextResponse.json({ error: 'Hesap seçimi zorunludur' }, { status: 400 })
    if (collectedAmount <= 0 && penaltyAmount <= 0) return NextResponse.json({ error: 'Tahsilat veya ceza tutarı girin' }, { status: 400 })

    const rec = await prisma.notaryProcess.findUnique({
      where: { id },
      include: {
        leaseContract: { select: { contractNo: true, currency: true } },
        tenantCari: { select: { id: true, name: true } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Noter süreci bulunamadı' }, { status: 404 })

    let linkedTransactionId: string | null = null
    if (collectedAmount > 0) {
      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GELIR',
          accountId,
          transactionDate: new Date(),
          paymentMethod: 'HAVALE_EFT',
          cashCariId: rec.tenantCariId,
          description: `Noter ihtarı tahsilatı (${rec.leaseContract?.contractNo || '-'})`,
          netAmount: collectedAmount,
          currency: rec.leaseContract?.currency || 'TRY',
          status: 'APPROVED',
        },
      })
      linkedTransactionId = tx.id
      await prisma.cariLedger.create({
        data: {
          cashCariId: rec.tenantCariId,
          transactionDate: new Date(),
          docType: 'NOTARY_COLLECTION',
          docNo: rec.journalNo || rec.leaseContract?.contractNo || undefined,
          description: 'Noter ihtar süreci sonrası tahsilat',
          debit: 0,
          credit: collectedAmount,
        },
      })
    }

    if (penaltyAmount > 0) {
      await prisma.cashTransaction.create({
        data: {
          transactionType: 'GELIR',
          accountId,
          transactionDate: new Date(),
          paymentMethod: 'HAVALE_EFT',
          cashCariId: rec.tenantCariId,
          description: `Noter ihtarı gecikme cezası (${rec.leaseContract?.contractNo || '-'})`,
          netAmount: penaltyAmount,
          currency: rec.leaseContract?.currency || 'TRY',
          status: 'APPROVED',
        },
      })
      await prisma.cariLedger.create({
        data: {
          cashCariId: rec.tenantCariId,
          transactionDate: new Date(),
          docType: 'NOTARY_PENALTY',
          docNo: rec.journalNo || rec.leaseContract?.contractNo || undefined,
          description: 'Noter ihtarı gecikme cezası',
          debit: 0,
          credit: penaltyAmount,
        },
      })
    }

    const totalCollected = Number(rec.collectedAmount || 0) + collectedAmount
    const updated = await prisma.notaryProcess.update({
      where: { id },
      data: {
        linkedTransactionId: linkedTransactionId || rec.linkedTransactionId,
        collectedAmount: totalCollected,
        penaltyAmount: Number(rec.penaltyAmount || 0) + Math.max(0, penaltyAmount),
        paymentReceivedAt: new Date(),
        status: 'PAYMENT_RECEIVED',
      },
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Notary payment error:', error)
    return NextResponse.json({ error: 'Ödeme işlenemedi' }, { status: 500 })
  }
}
