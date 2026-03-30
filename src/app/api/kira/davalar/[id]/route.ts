import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function asNumber(v: unknown): number {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function buildCaseNo(item: { journalNo: string | null; id: string; createdAt: Date }) {
  if (item.journalNo) return item.journalNo
  const yy = item.createdAt.getFullYear()
  return `DAVA-${yy}-${item.id.slice(-5).toUpperCase()}`
}

function mapProcessToCaseType(processType: string) {
  if (processType === 'TAHLIYE_IHTARI' || processType === 'FESIH_BILDIRIMI') return 'TAHLIYE'
  if (processType === 'KIRA_ODEME_IHTARI') return 'ICRA'
  if (processType === 'BORC_BILDIRIMI') return 'ALACAK'
  return 'TESPIT'
}

function extractCaseTag(description: string | null | undefined): string | null {
  if (!description) return null
  const match = description.match(/\[DAVA:([^\]]+)\]/)
  return match?.[1] || null
}

function parseEventLines(noticeContent?: string | null) {
  const out: { date: Date; type: string; text: string }[] = []
  if (!noticeContent) return out
  for (const line of noticeContent.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('@@EVENT|')) continue
    const [, dateRaw, typeRaw, ...msg] = trimmed.split('|')
    if (!dateRaw || !typeRaw) continue
    const date = new Date(dateRaw)
    if (Number.isNaN(date.getTime())) continue
    out.push({
      date,
      type: typeRaw,
      text: msg.join('|') || '',
    })
  }
  return out
}

function parseMeta(legalBasis?: string | null) {
  const out: Record<string, string> = {}
  if (!legalBasis) return out
  const lines = legalBasis.split('\n').map((x) => x.trim()).filter(Boolean)
  for (const line of lines) {
    if (!line.startsWith('@@')) continue
    if (line.startsWith('@@EVENT|')) continue
    const idx = line.indexOf(':')
    if (idx <= 2) continue
    const k = line.slice(2, idx).trim().toUpperCase()
    const v = line.slice(idx + 1).trim()
    out[k] = v
  }
  return out
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const rec = await prisma.notaryProcess.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true } },
        leaseContract: { select: { id: true, contractNo: true, currency: true, accountId: true } },
        tenantCari: { select: { id: true, name: true } },
        landlordCari: { select: { id: true, name: true } },
        responsibleUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { where: { isActiveVersion: true }, orderBy: { uploadedAt: 'desc' } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Dava kaydı bulunamadı' }, { status: 404 })

    const txList = await prisma.cashTransaction.findMany({
      where: {
        description: { contains: `[DAVA:${id}]` },
      },
      orderBy: [{ transactionDate: 'desc' }],
      include: {
        account: { select: { id: true, name: true } },
      },
    })

    const masraflar = txList
      .filter((t) => t.transactionType === 'GIDER')
      .map((t) => ({
        id: t.id,
        tarih: t.transactionDate,
        tutar: asNumber(t.netAmount),
        aciklama: t.description || 'Dava masrafı',
        hesap: t.account?.name || '—',
      }))

    const tahsilatlar = txList
      .filter((t) => t.transactionType === 'GELIR')
      .map((t) => ({
        id: t.id,
        tarih: t.transactionDate,
        tutar: asNumber(t.netAmount),
        aciklama: t.description || 'Dava tahsilatı',
        hesap: t.account?.name || '—',
      }))

    const debt = asNumber(rec.debtAmount)
    const collectedFromCase = asNumber(rec.collectedAmount)
    const collectedFromTx = tahsilatlar.reduce((s, x) => s + x.tutar, 0)
    const tahsilEdilen = Math.max(collectedFromCase, collectedFromTx)
    const masrafToplam = masraflar.reduce((s, x) => s + x.tutar, 0)
    const kalan = Math.max(0, debt - tahsilEdilen)

    const meta = parseMeta(rec.legalBasis)
    const timeline: { date: Date; type: string; text: string }[] = [
      { date: rec.createdAt, type: 'SISTEM', text: 'Dava kaydı açıldı' },
    ]
    if (rec.noticeDate) timeline.push({ date: rec.noticeDate, type: 'TEBLIGAT', text: 'Tebligat süreci başlatıldı' })
    if (rec.legalEligibleAt) timeline.push({ date: rec.legalEligibleAt, type: 'DURUSMA', text: 'Hukuki eşik oluştu / duruşma hazırlığı' })
    for (const t of masraflar) timeline.push({ date: new Date(t.tarih), type: 'MASRAF', text: `${t.aciklama} (${t.tutar.toLocaleString('tr-TR')} TRY)` })
    for (const t of tahsilatlar) timeline.push({ date: new Date(t.tarih), type: 'TAHSILAT', text: `${t.aciklama} (${t.tutar.toLocaleString('tr-TR')} TRY)` })
    timeline.push(...parseEventLines(rec.noticeContent))
    timeline.sort((a, b) => b.date.getTime() - a.date.getTime())

    const caseType = mapProcessToCaseType(rec.processType)
    const lawyerName = rec.responsibleUser
      ? ([rec.responsibleUser.firstName, rec.responsibleUser.lastName].filter(Boolean).join(' ') || rec.responsibleUser.email)
      : 'Atanmadı'
    const nextHearing = meta.NEXT_HEARING ? new Date(meta.NEXT_HEARING) : null
    const extra = {
      mahkeme: meta.COURT || '',
      dosyaNo: meta.FILE_NO || '',
      tebligatYontemi: meta.DELIVERY || '',
    }

    return NextResponse.json({
      id: rec.id,
      davaNo: buildCaseNo(rec),
      durum: rec.status,
      tur: caseType,
      davaTuru: rec.processType,
      kiraci: rec.tenantCari?.name || '—',
      kiraciId: rec.tenantCariId,
      tasinmaz: rec.property?.title || '—',
      tasinmazId: rec.propertyId,
      avukat: lawyerName,
      avukatId: rec.responsibleUserId,
      acilisTarihi: rec.createdAt,
      sonrakiDurusma: nextHearing && !Number.isNaN(nextHearing.getTime()) ? nextHearing : null,
      tahliyeSureci: caseType === 'TAHLIYE',
      sonuc: meta.RESULT || 'PENDING',
      tahliyeOldu: meta.EVICTED === '1' || meta.EVICTED === 'TRUE',
      timeline,
      finansOzet: {
        alacakToplam: debt,
        tahsilEdilen,
        kalan,
        masrafToplam,
      },
      masraflar,
      tahsilatlar,
      documents: (rec.documents || []).map((d) => ({
        id: d.id,
        docType: d.docType,
        originalFileName: d.originalFileName,
        uploadedAt: d.uploadedAt,
      })),
      extra,
      defaultAccountId: rec.leaseContract?.accountId || null,
      noteText: rec.noticeContent || '',
      legalBasis: rec.legalBasis || '',
    })
  } catch (error) {
    console.error('Kira dava detay error:', error)
    return NextResponse.json({ error: 'Dava detayı alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))

    const existing = await prisma.notaryProcess.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const data: Record<string, unknown> = {}
    if (body?.status) data.status = String(body.status)
    if (body?.responsibleUserId !== undefined) data.responsibleUserId = body.responsibleUserId ? String(body.responsibleUserId) : null
    if (body?.noticeDate !== undefined) data.noticeDate = body.noticeDate ? new Date(String(body.noticeDate)) : null
    if (body?.periodStartDate !== undefined) data.periodStartDate = body.periodStartDate ? new Date(String(body.periodStartDate)) : null
    if (body?.lastPaymentDueDays !== undefined) data.lastPaymentDueDays = body.lastPaymentDueDays ? Number(body.lastPaymentDueDays) : null
    if (body?.legalBasis !== undefined) data.legalBasis = body.legalBasis ? String(body.legalBasis) : null
    if (body?.noticeContent !== undefined) data.noticeContent = body.noticeContent ? String(body.noticeContent) : null

    const updated = await prisma.notaryProcess.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Kira dava update error:', error)
    return NextResponse.json({ error: 'Dava güncellenemedi' }, { status: 500 })
  }
}
