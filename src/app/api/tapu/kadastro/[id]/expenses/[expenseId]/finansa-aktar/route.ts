import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

const KALEM_LABELS: Record<string, string> = {
  HARITA_MUHENDISI: 'Harita mühendisi ücreti',
  KADASTRO_HARCI: 'Kadastro harcı',
  BELEDIYE_HARCI: 'Belediye harcı',
  OLCUM_MASRAFI: 'Ölçüm masrafı',
  DIGER: 'Diğer',
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; expenseId: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const createdById = (token?.id ?? token?.sub) as string | null ?? null

    const { id, expenseId } = await params
    const expense = await prisma.cadastreExpense.findFirst({
      where: { id: expenseId, cadastreId: id },
      include: { cadastre: { select: { property: { select: { title: true } } } } },
    })
    if (!expense) return NextResponse.json({ error: 'Masraf bulunamadı' }, { status: 404 })
    if (expense.linkedTransactionId) return NextResponse.json({ error: 'Bu masraf zaten finansa aktarılmış' }, { status: 400 })
    if (!expense.accountId) return NextResponse.json({ error: 'Masraf için kasa/banka hesabı seçilmeli' }, { status: 400 })

    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GIDER',
        accountId: expense.accountId,
        transactionDate: expense.odemeTarihi ?? new Date(),
        paymentMethod: expense.odemeYontemi === 'havale' ? 'HAVALE_EFT' : 'NAKIT',
        netAmount: Number(expense.tutar),
        currency: expense.currency,
        description: `Kadastro - ${KALEM_LABELS[expense.kalemTipi] ?? expense.kalemTipi} (${expense.cadastre?.property?.title ?? 'Taşınmaz'})`,
        status: 'POSTED',
        postedAt: new Date(),
        createdById,
      },
    })

    await prisma.cadastreExpense.update({ where: { id: expenseId }, data: { linkedTransactionId: tx.id } })
    return NextResponse.json({ ok: true, transactionId: tx.id })
  } catch (error) {
    console.error('Kadastro finansa aktar error:', error)
    return NextResponse.json({ error: 'Finansa aktarılamadı' }, { status: 500 })
  }
}
