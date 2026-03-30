import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function asNumber(v: unknown) {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function lienTypeLabel(v: string | null | undefined) {
  if (!v) return '—'
  if (v.startsWith('DIGER:')) return v.slice(6) || 'Diğer'
  return v
}

function parseMeta(text?: string | null) {
  const out: Record<string, string> = {}
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim()
    if (!line.startsWith('@@')) continue
    const i = line.indexOf(':')
    if (i <= 2) continue
    out[line.slice(2, i).trim().toUpperCase()] = line.slice(i + 1).trim()
  }
  return out
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const rec = await prisma.enforcementLien.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true } },
        owner: { select: { id: true, adSoyad: true } },
        payments: { orderBy: { paymentDate: 'desc' }, include: { account: { select: { id: true, name: true } } } },
        events: { orderBy: { eventDate: 'desc' } },
        documents: { where: { isActiveVersion: true }, orderBy: { uploadedAt: 'desc' } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const totalDebt = asNumber(rec.totalAmount)
    const meta = parseMeta(rec.notes)
    const paidByPayments = rec.payments.reduce((s, p) => s + asNumber(p.amount), 0)
    const paid = Math.max(asNumber(rec.paidAmount), paidByPayments)
    const remaining = Math.max(0, totalDebt - paid)
    const expense = 0

    return NextResponse.json({
      id: rec.id,
      tasinmaz: rec.property?.title || '—',
      malik: rec.owner?.adSoyad || rec.ownerName || '—',
      tur: rec.propertyScope,
      hacizTuru: lienTypeLabel(rec.lienType),
      alacakli: rec.creditorName,
      tutar: totalDebt,
      oncelik: rec.priorityRank,
      satisaEngel: rec.isBlockingSale,
      durum: rec.lienStatus,
      riskSkoru: rec.riskScore,
      riskSeviyesi: rec.riskLevel,
      asama: rec.removalStage || '—',
      stageResponsible: meta.STAGE_RESPONSIBLE || null,
      stageDeadline: meta.STAGE_DEADLINE || null,
      hacizTarihi: rec.lienDate,
      basvuruTarihi: rec.removalStartedAt,
      tahminiSonuc: rec.estimatedResolveAt,
      tebligatTarihi: meta.NOTIFICATION_DATE || null,
      dosyaNo: meta.FILE_NO || null,
      processKind: meta.PROCESS_KIND || null,
      kaldirmaTarihi: rec.resolvedAt,
      timeline: rec.events.map((e) => ({ id: e.id, type: e.eventType, stage: e.stage, date: e.eventDate, note: e.note })),
      finansOzet: { toplamBorc: totalDebt, odenen: paid, kalan: remaining, masraf: expense },
      documents: rec.documents.map((d) => ({ id: d.id, docType: d.docType, fileName: d.originalFileName, uploadedAt: d.uploadedAt })),
      notes: rec.notes || '',
    })
  } catch (error) {
    console.error('UYAP icra detail error:', error)
    return NextResponse.json({ error: 'İcra detayı alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const existing = await prisma.enforcementLien.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const data: Record<string, unknown> = {}
    if (body?.lienType !== undefined) data.lienType = String(body.lienType)
    if (body?.creditorName !== undefined) data.creditorName = String(body.creditorName)
    if (body?.priorityRank !== undefined) data.priorityRank = Math.max(1, Number(body.priorityRank))
    if (body?.isBlockingSale !== undefined) data.isBlockingSale = Boolean(body.isBlockingSale)
    if (body?.riskScore !== undefined) data.riskScore = Math.max(0, Math.min(100, Number(body.riskScore)))
    if (body?.riskLevel !== undefined) data.riskLevel = String(body.riskLevel)
    if (body?.notes !== undefined) data.notes = body.notes ? String(body.notes) : null
    if (body?.estimatedResolveAt !== undefined) data.estimatedResolveAt = body.estimatedResolveAt ? new Date(String(body.estimatedResolveAt)) : null
    if (body?.lienStatus !== undefined) data.lienStatus = String(body.lienStatus)
    if (body?.removalStage !== undefined) data.removalStage = body.removalStage ? String(body.removalStage) : null

    const updated = await prisma.enforcementLien.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('UYAP icra update error:', error)
    return NextResponse.json({ error: 'İcra kaydı güncellenemedi' }, { status: 500 })
  }
}
