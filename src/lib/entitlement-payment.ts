import { prisma } from './db'
import { money } from './crm-workflow'
import { earningBalance } from './earning-balance'
export async function payEntitlement(
  input: { userId: string; periodId: string; accountId: string; paymentMethod?: string; amount: unknown; description?: string },
  actorId: string,
) {
  const amount = money(input.amount)
  if (amount <= 0) throw new Error('Tutar sıfırdan büyük olmalı')
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823744)`
    const [user, account, approval, balance] = await Promise.all([
      tx.user.findUnique({ where: { id: input.userId } }),
      tx.account.findUnique({ where: { id: input.accountId } }),
      tx.hakedisApproval.findUnique({ where: { userId_periodId: { userId: input.userId, periodId: input.periodId } } }),
      earningBalance(tx, input.userId, input.periodId),
    ])
    if (!user?.isActive || !account?.isActive) throw new Error('Aktif personel ve hesap seçin')
    if (account.currency !== 'TRY') throw new Error('TL kazanç ödemesi için TL hesabı seçin')
    if (balance.period.status === 'CLOSED') throw new Error('Kapalı döneme ödeme yapılamaz')
    if (approval?.status !== 'APPROVED') throw new Error('Broker onayı gerekli')
    const method = input.paymentMethod || 'HAVALE_EFT'
    if ((account.type === 'BANKA' || ['HAVALE_EFT', 'FAST'].includes(method)) && !user.iban?.trim())
      throw new Error('Personelin IBAN bilgisi gerekli')
    if (Math.round(amount * 100) > Math.round(balance.remaining * 100)) throw new Error(`Ödeme kalan kazancı (${balance.remaining} TL) aşamaz`)
    const payment = await tx.cashTransaction.create({
      data: {
        transactionType: 'GIDER',
        accountId: input.accountId,
        transactionDate: new Date(),
        paymentMethod: method,
        netAmount: amount,
        status: 'POSTED',
        postedAt: new Date(),
        createdById: actorId,
        hakedisUserId: input.userId,
        hakedisPeriodId: input.periodId,
        description: input.description || 'Personel kazanç ödemesi',
      },
    })
    return payment
  })
}
