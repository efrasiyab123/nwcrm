import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Personel hakediş ödemesi: Kasa fişi oluştur (GIDER) + hakedisUserId, hakedisPeriodId bağla */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { userId, periodId, accountId, paymentMethod, amount, description } = body as {
      userId?: string
      periodId?: string
      accountId?: string
      paymentMethod?: string
      amount?: number
      description?: string
    }
    if (!userId || !periodId || !accountId || amount == null || Number(amount) <= 0) {
      return NextResponse.json({ error: 'userId, periodId, accountId ve amount (pozitif) zorunlu' }, { status: 400 })
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, iban: true, isActive: true } })
    if (!user) return NextResponse.json({ error: 'Personel bulunamadı' }, { status: 404 })
    if (user.isActive === false) return NextResponse.json({ error: 'Pasif personel için ödeme yapılamaz' }, { status: 400 })
    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })
    const account = await prisma.account.findUnique({ where: { id: accountId }, select: { id: true, type: true } })
    if (!account) return NextResponse.json({ error: 'Hesap bulunamadı' }, { status: 404 })

    const method = paymentMethod || 'HAVALE_EFT'
    const isBankPayment = account.type === 'BANKA' || method === 'HAVALE_EFT' || method === 'FAST'
    if (isBankPayment && !user.iban?.trim()) return NextResponse.json({ error: 'Banka ödemesi için personelin IBAN bilgisi zorunludur' }, { status: 400 })

    const approval = await prisma.hakedisApproval.findUnique({
      where: { userId_periodId: { userId, periodId } },
    })
    if (!approval || approval.status !== 'APPROVED') {
      return NextResponse.json({ error: 'Onaylanmamış hakediş ödenemez' }, { status: 400 })
    }

    const amt = Number(amount)
    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GIDER',
        accountId,
        transactionDate: new Date(),
        paymentMethod: method,
        netAmount: amt,
        description: description || `Personel hakediş ödemesi - ${period.year}/${period.month}`,
        status: 'POSTED',
        postedAt: new Date(),
        hakedisUserId: userId,
        hakedisPeriodId: periodId,
      },
    })
    return NextResponse.json({ ok: true, transactionId: tx.id })
  } catch (error) {
    console.error('Hakedis pay error:', error)
    return NextResponse.json({ error: 'Ödeme kaydedilemedi' }, { status: 500 })
  }
}
