import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Toplu personel hakediş ödemesi: her kalem için ayrı Kasa fişi (GIDER) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { periodId, accountId, paymentMethod, description, items } = body as {
      periodId?: string
      accountId?: string
      paymentMethod?: string
      description?: string
      items?: { userId: string; amount: number }[]
    }
    if (!periodId || !accountId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: 'periodId, accountId ve items (en az bir satır) zorunlu' }, { status: 400 })
    }

    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })
    const account = await prisma.account.findUnique({ where: { id: accountId }, select: { id: true, type: true } })
    if (!account) return NextResponse.json({ error: 'Hesap bulunamadı' }, { status: 404 })
    const method = paymentMethod || 'HAVALE_EFT'
    const isBankPayment = account.type === 'BANKA' || method === 'HAVALE_EFT' || method === 'FAST'

    const created: string[] = []
    const errors: { userId: string; message: string }[] = []

    for (const item of items) {
      const userId = item?.userId
      const amount = Number(item?.amount)
      if (!userId || amount <= 0) {
        if (userId) errors.push({ userId, message: 'Tutar geçersiz' })
        continue
      }

      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, iban: true, isActive: true } })
      if (!user) {
        errors.push({ userId, message: 'Personel bulunamadı' })
        continue
      }
      if (user.isActive === false) {
        errors.push({ userId, message: 'Pasif personel için ödeme yapılamaz' })
        continue
      }
      if (isBankPayment && !user.iban?.trim()) {
        errors.push({ userId, message: 'IBAN yok, banka ödemesi yapılamaz' })
        continue
      }

      const approval = await prisma.hakedisApproval.findUnique({
        where: { userId_periodId: { userId, periodId } },
      })
      if (!approval || approval.status !== 'APPROVED') {
        errors.push({ userId, message: 'Onaylanmamış hakediş ödenemez' })
        continue
      }

      try {
        const tx = await prisma.cashTransaction.create({
          data: {
            transactionType: 'GIDER',
            accountId,
            transactionDate: new Date(),
            paymentMethod: method,
            netAmount: amount,
            description: description?.trim() || `Personel hakediş - ${period.year}/${period.month}`,
            status: 'POSTED',
            postedAt: new Date(),
            hakedisUserId: userId,
            hakedisPeriodId: periodId,
          },
        })
        created.push(tx.id)
      } catch (e) {
        errors.push({ userId, message: 'Fiş oluşturulamadı' })
      }
    }

    return NextResponse.json({ ok: true, created: created.length, transactionIds: created, errors })
  } catch (error) {
    console.error('Hakedis pay-batch error:', error)
    return NextResponse.json({ error: 'Toplu ödeme işlenemedi' }, { status: 500 })
  }
}
