import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** Prim ödemesi: Kasa/Banka çıkış fişi oluştur, payroll paidAmount güncelle. */
export async function POST(req: NextRequest) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const userId = (token?.id ?? token?.sub) as string | undefined
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const body = await req.json()
    const { payrollSummaryId, accountId, paymentMethod, amount, transactionDate } = body as {
      payrollSummaryId?: string
      accountId?: string
      paymentMethod?: string
      amount?: number
      transactionDate?: string
    }

    if (!payrollSummaryId || !accountId || amount == null || amount <= 0)
      return NextResponse.json({ error: 'payrollSummaryId, accountId ve amount (>0) gerekli' }, { status: 400 })

    const summary = await prisma.payrollSummary.findUnique({
      where: { id: payrollSummaryId },
      include: { period: true, user: { select: { firstName: true, lastName: true } } },
    })
    if (!summary) return NextResponse.json({ error: 'Bordro kaydı bulunamadı' }, { status: 404 })

    const payable = Number(summary.payableNet)
    const alreadyPaid = Number(summary.paidAmount)
    const payAmount = Math.min(Number(amount), payable - alreadyPaid)
    if (payAmount <= 0)
      return NextResponse.json({ error: 'Ödenecek tutar kalmadı veya geçersiz tutar' }, { status: 400 })

    const account = await prisma.account.findUnique({ where: { id: accountId } })
    if (!account || !account.isActive)
      return NextResponse.json({ error: 'Geçerli hesap seçiniz' }, { status: 400 })

    const date = transactionDate ? new Date(transactionDate) : new Date()
    const personName = [summary.user.firstName, summary.user.lastName].filter(Boolean).join(' ') || summary.userId
    const desc = `${summary.period.year}/${String(summary.period.month).padStart(2, '0')} Prim Ödemesi - ${personName}`

    const tx = await prisma.cashTransaction.create({
      data: {
        receiptNo: `PRIM-${Date.now().toString(36).toUpperCase()}`,
        transactionType: 'GIDER',
        accountId,
        transactionDate: date,
        paymentMethod: paymentMethod ?? 'HAVALE_EFT',
        cariType: 'Personel',
        netAmount: payAmount,
        description: desc,
        status: 'POSTED',
        createdById: userId,
        payrollSummaryId,
      },
    })

    const newPaid = alreadyPaid + payAmount
    const isFullyPaid = Number(newPaid) >= payable
    await prisma.payrollSummary.update({
      where: { id: payrollSummaryId },
      data: {
        paidAmount: newPaid,
        status: isFullyPaid ? 'PAID' : summary.status,
      },
    })

    if (isFullyPaid) {
      await prisma.commissionItem.updateMany({
        where: { payrollSummaryId },
        data: { status: 'PAID' },
      })
    }

    return NextResponse.json({
      transactionId: tx.id,
      receiptNo: tx.receiptNo,
      paidAmount: payAmount,
      payrollPaidTotal: Number(newPaid),
      status: isFullyPaid ? 'PAID' : summary.status,
    }, { status: 201 })
  } catch (error) {
    console.error('Closing pay error:', error)
    return NextResponse.json({ error: 'Ödeme fişi oluşturulamadı' }, { status: 500 })
  }
}
