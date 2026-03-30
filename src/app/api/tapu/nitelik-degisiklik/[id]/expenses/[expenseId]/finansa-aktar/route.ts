import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

const KALEM_LABELS: Record<string, string> = {
  TAPU_HARCI: 'Tapu harcı',
  DONER_SERMAYE: 'Döner sermaye',
  KADASTRO: 'Kadastro/ölçüm',
  BELEDIYE_HARCI: 'Belediye harcı',
  NOTER: 'Noter masrafı',
  DANISMANLIK: 'Danışmanlık/hizmet bedeli',
  DIGER: 'Diğer',
}

/** Masrafı finans modülüne GIDER fişi olarak yazar, expense.linkedTransactionId günceller */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; expenseId: string }> }
) {
  try {
    const token = await getToken({ req: _req, secret: process.env.NEXTAUTH_SECRET })
    const createdById = (token?.id ?? token?.sub) as string | null ?? null

    const { id, expenseId } = await params
    const expense = await prisma.propertyAttributeChangeExpense.findFirst({
      where: { id: expenseId, changeRequestId: id },
      include: { changeRequest: { select: { property: { select: { title: true } } } } },
    })
    if (!expense) return NextResponse.json({ error: 'Masraf bulunamadı' }, { status: 404 })
    if (expense.linkedTransactionId) return NextResponse.json({ error: 'Bu masraf zaten finansa aktarılmış' }, { status: 400 })
    if (!expense.accountId) return NextResponse.json({ error: 'Masraf için ödeme hesabı (kasa/banka) seçilmeli' }, { status: 400 })
    const odemeTarihi = expense.odemeTarihi ?? new Date()
    const paymentMethod = expense.odemeYontemi === 'havale' ? 'HAVALE_EFT' : expense.odemeYontemi === 'nakit' ? 'NAKIT' : 'NAKIT'
    const kalemLabel = KALEM_LABELS[expense.kalemTipi] ?? expense.kalemTipi
    const propTitle = expense.changeRequest?.property?.title ?? 'Taşınmaz'
    const description = `Nitelik değişikliği - ${kalemLabel} (${propTitle})`

    const tx = await prisma.cashTransaction.create({
      data: {
        transactionType: 'GIDER',
        accountId: expense.accountId,
        transactionDate: odemeTarihi,
        paymentMethod,
        netAmount: Number(expense.tutar),
        currency: expense.currency,
        description,
        status: 'POSTED',
        postedAt: new Date(),
        createdById,
      },
    })

    await prisma.propertyAttributeChangeExpense.update({
      where: { id: expenseId },
      data: { linkedTransactionId: tx.id },
    })

    return NextResponse.json({ ok: true, transactionId: tx.id })
  } catch (error) {
    console.error('Nitelik finansa aktar error:', error)
    return NextResponse.json({ error: 'Finansa aktarılamadı' }, { status: 500 })
  }
}
