import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function asNumber(v: unknown) {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function diffDays(a: Date, b: Date) {
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)))
}

function upsertMeta(base: string | null | undefined, updates: Record<string, string | null | undefined>) {
  const lines = String(base || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const skip = new Set(
    Object.entries(updates)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k.toUpperCase()),
  )
  const kept = lines.filter((line) => {
    if (!line.startsWith('@@')) return true
    const i = line.indexOf(':')
    if (i <= 2) return true
    return !skip.has(line.slice(2, i).trim().toUpperCase())
  })
  for (const [k, v] of Object.entries(updates)) {
    if (v == null || String(v).trim() === '') continue
    kept.push(`@@${k.toUpperCase()}:${String(v).trim()}`)
  }
  return kept.join('\n')
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action || '')
    const rec = await prisma.enforcementLien.findUnique({ where: { id } })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    if (action === 'ADD_PAYMENT') {
      const amount = asNumber(body?.amount)
      const accountId = body?.accountId ? String(body.accountId) : null
      if (!accountId) return NextResponse.json({ error: 'Hesap zorunlu' }, { status: 400 })
      if (amount <= 0) return NextResponse.json({ error: 'Tutar sıfırdan büyük olmalı' }, { status: 400 })

      const tx = await prisma.cashTransaction.create({
        data: {
          transactionType: 'GIDER',
          accountId,
          transactionDate: new Date(),
          paymentMethod: 'HAVALE_EFT',
          description: `İcra haciz ödeme [ICRA:${id}]`,
          netAmount: amount,
          currency: 'TRY',
          status: 'APPROVED',
        },
      })
      await prisma.enforcementLienPayment.create({
        data: {
          lienId: id,
          amount,
          paymentDate: new Date(),
          accountId,
          linkedTxId: tx.id,
          note: body?.note ? String(body.note) : null,
        },
      })
      const nextPaid = asNumber(rec.paidAmount) + amount
      const nextRemaining = Math.max(0, asNumber(rec.totalAmount) - nextPaid)
      await prisma.enforcementLien.update({
        where: { id },
        data: {
          paidAmount: nextPaid,
          remainingAmount: nextRemaining,
          lienStatus: nextRemaining <= 0 ? 'RESOLVED' : rec.lienStatus,
          resolvedAt: nextRemaining <= 0 ? new Date() : rec.resolvedAt,
          closureDays: nextRemaining <= 0 ? diffDays(rec.lienDate, new Date()) : rec.closureDays,
          removalStage: nextRemaining <= 0 ? 'RELEASED' : rec.removalStage,
        },
      })
      await prisma.enforcementLienEvent.create({
        data: { lienId: id, eventType: 'PAYMENT', stage: rec.removalStage || null, eventDate: new Date(), note: `Ödeme eklendi: ${amount.toLocaleString('tr-TR')} TRY` },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'START_REMOVAL') {
      await prisma.enforcementLien.update({
        where: { id },
        data: {
          lienStatus: 'REMOVAL_IN_PROGRESS',
          removalStartedAt: rec.removalStartedAt || new Date(),
          removalStage: 'STARTED',
          estimatedResolveAt: body?.estimatedResolveAt ? new Date(String(body.estimatedResolveAt)) : rec.estimatedResolveAt,
        },
      })
      await prisma.enforcementLienEvent.create({
        data: { lienId: id, eventType: 'REMOVAL_STARTED', stage: 'STARTED', eventDate: new Date(), note: body?.note ? String(body.note) : 'Kaldırma süreci başlatıldı' },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'ADVANCE_STAGE') {
      const stage = String(body?.stage || '')
      if (!['STARTED', 'IN_REVIEW', 'PENDING_APPROVAL', 'RELEASED'].includes(stage)) return NextResponse.json({ error: 'Geçersiz aşama' }, { status: 400 })
      const responsible = body?.responsible ? String(body.responsible) : null
      const deadline = body?.deadline ? String(body.deadline) : null
      const updatedNotes = upsertMeta(rec.notes, {
        STAGE_RESPONSIBLE: responsible,
        STAGE_DEADLINE: deadline,
      })
      await prisma.enforcementLien.update({
        where: { id },
        data: {
          lienStatus: stage === 'RELEASED' ? 'RESOLVED' : 'REMOVAL_IN_PROGRESS',
          removalStage: stage,
          estimatedResolveAt: deadline ? new Date(deadline) : rec.estimatedResolveAt,
          notes: updatedNotes || rec.notes,
          resolvedAt: stage === 'RELEASED' ? new Date() : rec.resolvedAt,
          closureDays: stage === 'RELEASED' ? diffDays(rec.lienDate, new Date()) : rec.closureDays,
          remainingAmount: stage === 'RELEASED' ? 0 : rec.remainingAmount,
        },
      })
      await prisma.enforcementLienEvent.create({
        data: { lienId: id, eventType: stage === 'RELEASED' ? 'RELEASED' : 'NOTE', stage, eventDate: new Date(), note: body?.note ? String(body.note) : `Aşama güncellendi: ${stage}${responsible ? ` | Sorumlu: ${responsible}` : ''}${deadline ? ` | Hedef: ${deadline}` : ''}` },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'ADD_STAGE') {
      const stage = String(body?.stage || '')
      if (!['STARTED', 'IN_REVIEW', 'PENDING_APPROVAL', 'RELEASED', 'DOC_PREP', 'APPLICATION_SENT', 'APPROVED', 'REJECTED'].includes(stage)) {
        return NextResponse.json({ error: 'Geçersiz aşama' }, { status: 400 })
      }
      const responsible = body?.responsible ? String(body.responsible) : null
      const deadline = body?.deadline ? String(body.deadline) : null
      const eventType = stage === 'REJECTED' ? 'NOTE' : stage === 'APPROVED' || stage === 'RELEASED' ? 'RELEASED' : 'NOTE'
      const updatedNotes = upsertMeta(rec.notes, {
        STAGE_RESPONSIBLE: responsible,
        STAGE_DEADLINE: deadline,
      })
      await prisma.enforcementLien.update({
        where: { id },
        data: {
          removalStage: ['DOC_PREP', 'APPLICATION_SENT'].includes(stage) ? 'IN_REVIEW' : (['APPROVED', 'REJECTED'].includes(stage) ? 'PENDING_APPROVAL' : stage),
          lienStatus: ['APPROVED', 'RELEASED'].includes(stage) ? 'RESOLVED' : 'REMOVAL_IN_PROGRESS',
          estimatedResolveAt: deadline ? new Date(deadline) : rec.estimatedResolveAt,
          notes: updatedNotes || rec.notes,
          resolvedAt: ['APPROVED', 'RELEASED'].includes(stage) ? new Date() : rec.resolvedAt,
          closureDays: ['APPROVED', 'RELEASED'].includes(stage) ? diffDays(rec.lienDate, new Date()) : rec.closureDays,
        },
      })
      await prisma.enforcementLienEvent.create({
        data: {
          lienId: id,
          eventType,
          stage: ['DOC_PREP', 'APPLICATION_SENT'].includes(stage) ? 'IN_REVIEW' : (['APPROVED', 'REJECTED'].includes(stage) ? 'PENDING_APPROVAL' : stage),
          eventDate: new Date(),
          note: `${String(body?.note || 'Yeni aşama eklendi')}${responsible ? ` | Sorumlu: ${responsible}` : ''}${deadline ? ` | Hedef: ${deadline}` : ''}${stage === 'REJECTED' ? ' | Sonuç: Ret' : ''}`,
        },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'ADD_NOTE') {
      const note = String(body?.note || '').trim()
      if (!note) return NextResponse.json({ error: 'Not zorunlu' }, { status: 400 })
      await prisma.enforcementLienEvent.create({
        data: { lienId: id, eventType: 'NOTE', stage: rec.removalStage || null, eventDate: new Date(), note },
      })
      return NextResponse.json({ ok: true })
    }

    if (action === 'CLOSE_PROCESS') {
      const result = String(body?.result || 'KALDIRILDI').toUpperCase()
      const resultNote = body?.resultNote ? String(body.resultNote) : null
      const updatedNotes = upsertMeta(rec.notes, {
        RESULT: result,
        RESULT_NOTE: resultNote,
      })
      await prisma.enforcementLien.update({
        where: { id },
        data: {
          lienStatus: 'RESOLVED',
          resolvedAt: new Date(),
          closureDays: diffDays(rec.lienDate, new Date()),
          remainingAmount: 0,
          removalStage: 'RELEASED',
          notes: updatedNotes || rec.notes,
        },
      })
      await prisma.enforcementLienEvent.create({
        data: { lienId: id, eventType: 'RELEASED', stage: 'RELEASED', eventDate: new Date(), note: body?.note ? String(body.note) : `Süreç kapatıldı | Sonuç: ${result}` },
      })
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
  } catch (error) {
    console.error('UYAP icra action error:', error)
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 })
  }
}
