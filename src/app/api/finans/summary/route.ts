import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Üst özet bar: bugün tahsilat/ödeme, kasa/banka bakiye, bu ay net. accountId boşsa tümü. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const accountId = searchParams.get('accountId') ?? ''

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const todayEnd = new Date(todayStart)
    todayEnd.setDate(todayEnd.getDate() + 1)
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)

    const statusFilter = { in: ['APPROVED', 'POSTED'] as const }
    const dateToday = { gte: todayStart, lt: todayEnd }
    const dateMonth = { gte: monthStart, lt: monthEnd }
    const accountFilter = accountId ? { accountId } : {}

    const baseWhere = { ...accountFilter, status: statusFilter }

    const [todayTahsilat, todayOdeme, monthTahsilat, monthOdeme, accounts, transactions] = await Promise.all([
      prisma.cashTransaction.aggregate({
        where: { ...baseWhere, transactionType: 'GELIR', transactionDate: dateToday },
        _sum: { netAmount: true },
      }),
      prisma.cashTransaction.aggregate({
        where: { ...baseWhere, transactionType: 'GIDER', transactionDate: dateToday },
        _sum: { netAmount: true },
      }),
      prisma.cashTransaction.aggregate({
        where: { ...baseWhere, transactionType: 'GELIR', transactionDate: dateMonth },
        _sum: { netAmount: true },
      }),
      prisma.cashTransaction.aggregate({
        where: { ...baseWhere, transactionType: 'GIDER', transactionDate: dateMonth },
        _sum: { netAmount: true },
      }),
      prisma.account.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
      prisma.cashTransaction.findMany({
        where: { status: statusFilter },
        select: { accountId: true, targetAccountId: true, transactionType: true, netAmount: true },
      }),
    ])

    const toNum = (v: unknown) => (v != null ? Number(v) : 0)
    const todayT = toNum(todayTahsilat._sum?.netAmount)
    const todayO = toNum(todayOdeme._sum?.netAmount)
    const monthT = toNum(monthTahsilat._sum?.netAmount)
    const monthO = toNum(monthOdeme._sum?.netAmount)

    const balances: { id: string; name: string; type: string; balance: number }[] = []
    for (const acc of accounts) {
      if (accountId && acc.id !== accountId) continue
      let balance = Number(acc.openingBalance)
      for (const t of transactions) {
        const net = Number(t.netAmount)
        if (t.transactionType === 'GELIR' && t.accountId === acc.id) balance += net
        if (t.transactionType === 'GIDER' && t.accountId === acc.id) balance -= net
        if (t.transactionType === 'DEVIR' && t.accountId === acc.id) balance += net
        if (t.transactionType === 'VIRMAN') {
          if (t.accountId === acc.id) balance -= net
          if (t.targetAccountId === acc.id) balance += net
        }
      }
      balances.push({
        id: acc.id,
        name: acc.name,
        type: acc.type,
        balance,
      })
    }

    const kasaBalance = balances.filter((b) => b.type === 'KASA').reduce((s, b) => s + b.balance, 0)
    const bankaBalance = balances.filter((b) => b.type === 'BANKA').reduce((s, b) => s + b.balance, 0)

    return NextResponse.json({
      todayTahsilat: todayT,
      todayOdeme: todayO,
      guncelKasaBakiye: kasaBalance,
      guncelBankaBakiye: bankaBalance,
      buAyNetNakit: monthT - monthO,
      buAyTahsilat: monthT,
      buAyOdeme: monthO,
      balances,
    })
  } catch (error) {
    console.error('Summary GET error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
