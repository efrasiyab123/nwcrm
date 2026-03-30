import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function asNumber(v: unknown): number {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function normalizeLegalBasis(base: string | null | undefined, updates: Record<string, string>) {
  const lines = (base || '').split('\n').filter(Boolean)
  const kept = lines.filter((line) => {
    const trimmed = line.trim().toUpperCase()
    if (!trimmed.startsWith('@@')) return true
    const key = trimmed.slice(2, trimmed.indexOf(':') > 0 ? trimmed.indexOf(':') : undefined)
    return !(key in updates)
  })
  for (const [k, v] of Object.entries(updates)) kept.push(`@@${k}:${v}`)
  return kept.join('\n').trim() || null
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action || '')

    const rec = await prisma.notaryProcess.findUnique({
      where: { id },
      include: {
        leaseContract: { select: { currency: true, contractNo: true } },
        tenantCari: { select: { id: true } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Dava kaydı bulunamadı' }, { status: 404 })

    if (action === 'ADD_EXPENSE') {
      const amount = asNumber(body?.amount)
      const accountId = body?.accountId ? String(body.accountId) : null
      const note = body?.note ? String(body.note) : 'Dava masrafı'
      if (!accountId) return NextResponse.json({ error: 'Hesap seçimi zorunlu' }, { status: 400 })
      if (amount <= 0) return NextResponse.json({ error: 'Masraf tutarı sıfırdan büyük olmalı' }, { status: 400 })

      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GIDER',
          accountId,
          transactionDate: new Date(),
          paymentMethod: 'HAVALE_EFT',
          cashCariId: rec.tenantCariId,
          description: `${note} [DAVA:${id}]`,
          netAmount: amount,
          currency: rec.leaseContract?.currency || 'TRY',
          status: 'APPROVED',
        },
      })
      return NextResponse.json({ id: tx.id }, { status: 201 })
    }

    if (action === 'ADD_COLLECTION') {
      const amount = asNumber(body?.amount)
      const accountId = body?.accountId ? String(body.accountId) : null
      const note = body?.note ? String(body.note) : 'Dava tahsilatı'
      if (!accountId) return NextResponse.json({ error: 'Hesap seçimi zorunlu' }, { status: 400 })
      if (amount <= 0) return NextResponse.json({ error: 'Tahsilat tutarı sıfırdan büyük olmalı' }, { status: 400 })

      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GELIR',
          accountId,
          transactionDate: new Date(),
          paymentMethod: 'HAVALE_EFT',
          cashCariId: rec.tenantCariId,
          description: `${note} [DAVA:${id}]`,
          netAmount: amount,
          currency: rec.leaseContract?.currency || 'TRY',
          status: 'APPROVED',
        },
      })

      const totalCollected = asNumber(rec.collectedAmount) + amount
      const debt = asNumber(rec.debtAmount)
      await prisma.notaryProcess.update({
        where: { id },
        data: {
          collectedAmount: totalCollected,
          linkedTransactionId: tx.id,
          paymentReceivedAt: new Date(),
          status: debt > 0 && totalCollected >= debt ? 'PAYMENT_RECEIVED' : rec.status,
        },
      })
      return NextResponse.json({ id: tx.id }, { status: 201 })
    }

    if (action === 'ADD_EVENT') {
      const eventType = String(body?.eventType || 'NOT')
      const note = String(body?.note || '').trim()
      if (!note) return NextResponse.json({ error: 'Açıklama zorunlu' }, { status: 400 })
      const line = `@@EVENT|${new Date().toISOString()}|${eventType}|${note}`
      const nextText = [rec.noticeContent || '', line].filter(Boolean).join('\n')
      const updated = await prisma.notaryProcess.update({
        where: { id },
        data: { noticeContent: nextText },
      })
      return NextResponse.json(updated)
    }

    if (action === 'CLOSE_CASE') {
      const result = String(body?.result || 'UZLASMA').toUpperCase()
      const evicted = Boolean(body?.evicted)
      const legalBasis = normalizeLegalBasis(rec.legalBasis, {
        RESULT: result,
        EVICTED: evicted ? '1' : '0',
      })
      const updated = await prisma.notaryProcess.update({
        where: { id },
        data: {
          status: 'CLOSED',
          legalBasis,
        },
      })
      return NextResponse.json(updated)
    }

    return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
  } catch (error) {
    console.error('Kira dava action error:', error)
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 })
  }
}
