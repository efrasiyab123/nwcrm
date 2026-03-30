import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** Veraset vergisi taksit ödemesini finans modülünde GIDER fişi olarak yazar (gider kategorisi: Veraset ve İntikal Vergisi), installment.linkedTransactionId ve paidAmount günceller */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; installmentId: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const createdById = (token?.id ?? token?.sub) as string | null ?? null

    const body = await req.json().catch(() => ({}))
    const { accountId, paymentDate } = body as { accountId?: string; paymentDate?: string }
    if (!accountId) return NextResponse.json({ error: 'Ödeme hesabı (kasa/banka) seçiniz' }, { status: 400 })

    const { id, installmentId } = await params
    const inst = await prisma.inheritanceTaxInstallment.findFirst({
      where: { id: installmentId, inheritanceId: id },
      include: { inheritance: { include: { property: { select: { title: true } } } } },
    })
    if (!inst) return NextResponse.json({ error: 'Taksit bulunamadı' }, { status: 404 })
    if (inst.linkedTransactionId) return NextResponse.json({ error: 'Bu taksit zaten finansa aktarılmış' }, { status: 400 })

    const amount = Number(inst.amount)
    const paid = Number(inst.paidAmount)
    const remaining = Math.max(0, amount - paid)
    if (remaining <= 0) return NextResponse.json({ error: 'Taksit tutarı zaten ödenmiş' }, { status: 400 })

    const transactionDate = paymentDate ? new Date(paymentDate) : new Date()
    const propTitle = inst.inheritance?.property?.title ?? 'Taşınmaz'
    const description = `Veraset ve İntikal Vergisi - Taksit ${inst.installmentNo} (${propTitle})`

    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GIDER',
        accountId: String(accountId),
        transactionDate,
        paymentMethod: 'NAKIT',
        netAmount: remaining,
        currency: 'TRY',
        description,
        status: 'POSTED',
        postedAt: new Date(),
        createdById,
      },
    })

    await prisma.inheritanceTaxInstallment.update({
      where: { id: installmentId },
      data: {
        linkedTransactionId: tx.id,
        paidAmount: amount,
        paidAt: transactionDate,
      },
    })

    return NextResponse.json({ ok: true, transactionId: tx.id })
  } catch (error) {
    console.error('Miras tax finansa aktar error:', error)
    return NextResponse.json({ error: 'Finansa aktarılamadı' }, { status: 500 })
  }
}
