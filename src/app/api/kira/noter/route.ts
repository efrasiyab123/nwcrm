import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'READY_FOR_NOTARY', 'SENT', 'DELIVERED', 'RETURNED', 'PAYMENT_RECEIVED', 'LEGAL_PROCESS_STARTED', 'CLOSED'] as const
const PROCESS_TYPES = ['KIRA_ODEME_IHTARI', 'TAHLIYE_IHTARI', 'FESIH_BILDIRIMI', 'KIRA_ARTIS_BILDIRIMI', 'BORC_BILDIRIMI', 'DIGER'] as const
const WARNING_REASONS = ['RENT_DELAY_30_PLUS', 'AIDAT_BORCU', 'SOZLESME_IHLALI', 'TAHLIYE_SURESI_DOLDU', 'ABONELIK_DEVRI_YOK', 'SITE_BORCU', 'DIGER'] as const

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}

function asNum(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

async function refreshNotaryStatuses() {
  const now = new Date()
  const list = await prisma.notaryProcess.findMany({
    where: { status: { in: ['DELIVERED', 'RETURNED', 'SENT', 'READY_FOR_NOTARY'] } },
    select: {
      id: true,
      status: true,
      debtAmount: true,
      collectedAmount: true,
      periodStartDate: true,
      lastPaymentDueDays: true,
      paymentReceivedAt: true,
    },
  })

  for (const x of list) {
    const debt = Number(x.debtAmount || 0)
    const collected = Number(x.collectedAmount || 0)
    const periodStart = x.periodStartDate
    const dueDays = x.lastPaymentDueDays || 0
    const legalEligible = Boolean(periodStart && dueDays > 0 && now.getTime() > (periodStart.getTime() + (dueDays * 24 * 60 * 60 * 1000)) && collected < debt)
    const status = x.paymentReceivedAt || (collected > 0 && collected >= debt && debt > 0) ? 'PAYMENT_RECEIVED' : x.status
    if (status !== x.status || legalEligible) {
      await prisma.notaryProcess.update({
        where: { id: x.id },
        data: {
          status,
          legalEligible,
          legalEligibleAt: legalEligible ? now : null,
          paymentReceivedAt: status === 'PAYMENT_RECEIVED' ? (x.paymentReceivedAt || now) : null,
        },
      })
    }
  }
}

async function buildSuggestedList(q?: string) {
  const overdueRows = await prisma.rentCollection.findMany({
    where: { status: 'OVERDUE', delayDays: { gte: 30 } },
    include: {
      leaseTracking: {
        include: {
          property: { select: { id: true, title: true } },
          tenantCari: { select: { id: true, name: true } },
          landlordCari: { select: { id: true, name: true } },
          leaseContract: { select: { id: true, contractNo: true } },
          subscriptions: { select: { transferStatus: true, hasDebt: true, debtAmount: true } },
          siteTrackings: { include: { dues: { where: { status: 'OVERDUE' }, select: { expectedDue: true, paidAmount: true } } } },
        },
      },
    },
    orderBy: [{ delayDays: 'desc' }, { updatedAt: 'desc' }],
    take: 100,
  })

  const grouped = new Map<string, any>()
  for (const row of overdueRows) {
    const tr = row.leaseTracking
    if (!tr) continue
    const key = tr.leaseContractId
    const existing = grouped.get(key) || {
      property: tr.property,
      tenantCari: tr.tenantCari,
      landlordCari: tr.landlordCari,
      leaseContract: tr.leaseContract,
      debtAmount: 0,
      delayDays: 0,
      reasons: new Set<string>(),
      suggestedNoticeType: 'KIRA_ODEME_IHTARI',
      responsibleUser: null as string | null,
    }
    existing.debtAmount += Number(row.remainingAmount || 0)
    existing.delayDays = Math.max(existing.delayDays, row.delayDays || 0)
    existing.reasons.add('RENT_DELAY_30_PLUS')
    if (tr.subscriptions.some((s) => s.transferStatus === 'PENDING_TRANSFER')) existing.reasons.add('ABONELIK_DEVRI_YOK')
    if (tr.subscriptions.some((s) => s.hasDebt || Number(s.debtAmount || 0) > 0)) existing.reasons.add('AIDAT_BORCU')
    if (tr.siteTrackings.some((site) => site.dues.some((d) => Number(d.expectedDue) > Number(d.paidAmount)))) existing.reasons.add('SITE_BORCU')
    grouped.set(key, existing)
  }

  const suggested = Array.from(grouped.values()).map((x) => ({
    property: x.property,
    tenantCari: x.tenantCari,
    landlordCari: x.landlordCari,
    leaseContract: x.leaseContract,
    debtAmount: x.debtAmount,
    delayDays: x.delayDays,
    reasons: Array.from(x.reasons),
    suggestedNoticeType: x.suggestedNoticeType,
    responsibleUser: x.responsibleUser,
  }))

  if (!q) return suggested
  const t = q.toLowerCase()
  return suggested.filter((x) => {
    const src = `${x.property?.title || ''} ${x.tenantCari?.name || ''} ${x.landlordCari?.name || ''} ${x.leaseContract?.contractNo || ''}`.toLowerCase()
    return src.includes(t)
  })
}

export async function GET(req: NextRequest) {
  try {
    await refreshNotaryStatuses()
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q')?.trim() || ''
    const status = searchParams.get('status')?.trim()
    const tab = searchParams.get('tab')?.trim() || ''

    const where: Record<string, unknown> = {}
    if (status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) where.status = status
    if (q) {
      where.OR = [
        { notaryName: { contains: q, mode: 'insensitive' } },
        { journalNo: { contains: q, mode: 'insensitive' } },
        { leaseContract: { contractNo: { contains: q, mode: 'insensitive' } } },
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { tenantCari: { name: { contains: q, mode: 'insensitive' } } },
        { landlordCari: { name: { contains: q, mode: 'insensitive' } } },
      ]
    }

    const list = await prisma.notaryProcess.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        property: { select: { id: true, title: true } },
        leaseContract: { select: { id: true, contractNo: true } },
        tenantCari: { select: { id: true, name: true } },
        landlordCari: { select: { id: true, name: true } },
        responsibleUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { where: { isActiveVersion: true }, orderBy: { uploadedAt: 'desc' } },
      },
    })

    const suggested = tab === 'SUGGESTED' || !tab ? await buildSuggestedList(q || undefined) : []
    const hasOpen = await prisma.notaryProcess.findMany({
      where: { status: { in: ['DRAFT', 'READY_FOR_NOTARY', 'SENT', 'DELIVERED', 'RETURNED'] } },
      select: { leaseContractId: true },
    })
    const openSet = new Set(hasOpen.map((x) => x.leaseContractId))
    const filteredSuggested = suggested.filter((x) => !openSet.has(x.leaseContract?.id))

    return NextResponse.json({
      list: list.map((x) => ({
        ...x,
        debtAmount: x.debtAmount != null ? Number(x.debtAmount) : null,
        collectedAmount: x.collectedAmount != null ? Number(x.collectedAmount) : null,
        penaltyAmount: x.penaltyAmount != null ? Number(x.penaltyAmount) : null,
      })),
      suggested: filteredSuggested,
    })
  } catch (error) {
    console.error('Notary list error:', error)
    return NextResponse.json({ error: 'Noter kayıtları alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    if (!body.leaseContractId) return NextResponse.json({ error: 'Sözleşme zorunludur' }, { status: 400 })
    if (!body.noticeDate) return NextResponse.json({ error: 'İhtar tarihi zorunludur' }, { status: 400 })

    const contract = await prisma.leaseContract.findUnique({
      where: { id: String(body.leaseContractId) },
      include: { property: { select: { id: true } } },
    })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const created = await prisma.notaryProcess.create({
      data: {
        propertyId: contract.propertyId,
        leaseContractId: contract.id,
        tenantCariId: body.tenantCariId ? String(body.tenantCariId) : contract.tenantCariId,
        landlordCariId: body.landlordCariId ? String(body.landlordCariId) : contract.landlordCariId,
        responsibleUserId: body.responsibleUserId ? String(body.responsibleUserId) : null,
        processType: PROCESS_TYPES.includes(body.processType) ? body.processType : 'DIGER',
        warningReason: body.warningReason && WARNING_REASONS.includes(body.warningReason) ? body.warningReason : null,
        suggestedNoticeType: body.suggestedNoticeType ? String(body.suggestedNoticeType) : null,
        noticeDate: new Date(String(body.noticeDate)),
        notaryName: body.notaryName ? String(body.notaryName) : null,
        journalNo: body.journalNo ? String(body.journalNo) : null,
        deliveryMethod: body.deliveryMethod ? String(body.deliveryMethod) : null,
        noticeContent: body.noticeContent ? String(body.noticeContent) : null,
        debtAmount: asNum(body.debtAmount),
        lastPaymentDueDays: body.lastPaymentDueDays ? Number(body.lastPaymentDueDays) : null,
        periodStartDate: toDate(body.periodStartDate),
        legalBasis: body.legalBasis ? String(body.legalBasis) : null,
        status: STATUS_LIST.includes(body.status) ? body.status : 'DRAFT',
        linkedTransactionId: body.linkedTransactionId ? String(body.linkedTransactionId) : null,
        collectedAmount: asNum(body.collectedAmount),
        penaltyAmount: asNum(body.penaltyAmount),
        paymentReceivedAt: toDate(body.paymentReceivedAt),
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Notary create error:', error)
    return NextResponse.json({ error: 'Noter işlemi oluşturulamadı' }, { status: 500 })
  }
}
