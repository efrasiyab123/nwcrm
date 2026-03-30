import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; dueId: string }> }
) {
  try {
    const { id, dueId } = await params
    const tracking = await prisma.leaseTracking.findUnique({ where: { id }, include: { leaseContract: true, siteTrackings: true } })
    if (!tracking) return NextResponse.json({ error: 'Takip kaydı bulunamadı' }, { status: 404 })
    const site = tracking.siteTrackings[0]
    if (!site) return NextResponse.json({ error: 'Site kaydı bulunamadı' }, { status: 404 })
    const due = await prisma.siteDue.findFirst({ where: { id: dueId, siteTrackingId: site.id } })
    if (!due) return NextResponse.json({ error: 'Aidat satırı bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const paid = Number(body.paidAmount || 0)
    if (!paid || paid <= 0) return NextResponse.json({ error: 'Ödeme tutarı giriniz' }, { status: 400 })
    const accountId = body.accountId ? String(body.accountId) : tracking.leaseContract.accountId

    let txId: string | null = null
    const payByLandlord = site.aidatSorumlusu === 'LANDLORD' || (site.aidatSorumlusu === 'SHARED' && Boolean(body.landlordPays))
    if (payByLandlord) {
      if (!accountId) return NextResponse.json({ error: 'Malik ödemesi için hesap seçiniz' }, { status: 400 })
      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GIDER',
          accountId,
          transactionDate: body.paymentDate ? new Date(String(body.paymentDate)) : new Date(),
          paymentMethod: body.paymentMethod ? String(body.paymentMethod) : 'HAVALE_EFT',
          cashCariId: tracking.landlordCariId,
          netAmount: paid,
          currency: tracking.leaseContract.currency,
          description: `Site aidat ödemesi ${due.period}`,
          status: 'POSTED',
          postedAt: new Date(),
        },
      })
      txId = tx.id
    }

    const newPaid = Number(due.paidAmount) + paid
    const status = newPaid >= Number(due.expectedDue) ? 'PAID' : 'EXPECTED'
    const updated = await prisma.siteDue.update({
      where: { id: dueId },
      data: { paidAmount: newPaid, status, linkedTransactionId: txId || due.linkedTransactionId },
    })
    return NextResponse.json({ ...updated, expectedDue: Number(updated.expectedDue), paidAmount: Number(updated.paidAmount) })
  } catch (error) {
    console.error('Site due payment error:', error)
    return NextResponse.json({ error: 'Aidat ödemesi kaydedilemedi' }, { status: 500 })
  }
}
