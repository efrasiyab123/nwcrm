import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const OPEN_CASE_STATUSES = ['DRAFT', 'READY_FOR_NOTARY', 'SENT', 'DELIVERED', 'RETURNED', 'LEGAL_PROCESS_STARTED'] as const
const RESOLVED_CASE_STATUSES = ['PAYMENT_RECEIVED', 'CLOSED'] as const
const ALL_CASE_STATUSES = [...OPEN_CASE_STATUSES, ...RESOLVED_CASE_STATUSES] as const

type ModuleTab = 'ACTIVE' | 'RISK' | 'RESOLVED' | 'EXPENSE'
type CaseType = 'TAHLIYE' | 'ICRA' | 'ALACAK' | 'TESPIT'

function asNumber(v: unknown): number {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function mapProcessToCaseType(processType: string): CaseType {
  if (processType === 'TAHLIYE_IHTARI' || processType === 'FESIH_BILDIRIMI') return 'TAHLIYE'
  if (processType === 'KIRA_ODEME_IHTARI') return 'ICRA'
  if (processType === 'BORC_BILDIRIMI') return 'ALACAK'
  return 'TESPIT'
}

function mapCaseTypeToProcess(caseType: CaseType): string {
  if (caseType === 'TAHLIYE') return 'TAHLIYE_IHTARI'
  if (caseType === 'ICRA') return 'KIRA_ODEME_IHTARI'
  if (caseType === 'ALACAK') return 'BORC_BILDIRIMI'
  return 'DIGER'
}

function buildCaseNo(item: { journalNo: string | null; id: string; createdAt: Date }) {
  if (item.journalNo) return item.journalNo
  const yy = item.createdAt.getFullYear()
  return `DAVA-${yy}-${item.id.slice(-5).toUpperCase()}`
}

function computeRiskScore(delayDays: number, unpaidAmount: number, hasSiteDebt: boolean, hasSubscriptionDebt: boolean) {
  let score = Math.min(100, Math.round((delayDays * 1.3) + (unpaidAmount / 1000) * 5))
  if (hasSiteDebt) score += 8
  if (hasSubscriptionDebt) score += 8
  return Math.max(0, Math.min(100, score))
}

function extractCaseTag(description: string | null | undefined): string | null {
  if (!description) return null
  const match = description.match(/\[DAVA:([^\]]+)\]/)
  return match?.[1] || null
}

function parseMeta(legalBasis?: string | null) {
  const out: Record<string, string> = {}
  if (!legalBasis) return out
  const lines = legalBasis.split('\n').map((x) => x.trim()).filter(Boolean)
  for (const line of lines) {
    if (!line.startsWith('@@')) continue
    const idx = line.indexOf(':')
    if (idx <= 2) continue
    const k = line.slice(2, idx).trim().toUpperCase()
    const v = line.slice(idx + 1).trim()
    out[k] = v
  }
  return out
}

function upsertMeta(base: string | null | undefined, updates: Record<string, string>) {
  const lines = (base || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const clean = lines.filter((line) => {
    if (!line.startsWith('@@')) return true
    const idx = line.indexOf(':')
    if (idx <= 2) return true
    const key = line.slice(2, idx).trim().toUpperCase()
    return !(key in updates)
  })
  for (const [k, v] of Object.entries(updates)) clean.push(`@@${k}:${v}`)
  return clean.join('\n')
}

async function buildSummary() {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
  const upcomingEdge = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000)

  const [openCases, openedThisMonth, overdueRows, legalExpenses] = await Promise.all([
    prisma.notaryProcess.findMany({
      where: { status: { in: [...OPEN_CASE_STATUSES] } },
      select: {
        id: true,
        debtAmount: true,
        collectedAmount: true,
        periodStartDate: true,
        lastPaymentDueDays: true,
      },
    }),
    prisma.notaryProcess.count({ where: { createdAt: { gte: monthStart, lte: monthEnd } } }),
    prisma.rentCollection.findMany({
      where: { status: 'OVERDUE', remainingAmount: { gt: 0 } },
      select: {
        leaseContractId: true,
        remainingAmount: true,
        delayDays: true,
      },
    }),
    prisma.cashTransaction.findMany({
      where: {
        transactionType: 'GIDER',
        description: { contains: '[DAVA:' },
      },
      select: { netAmount: true },
    }),
  ])

  const activeCaseLeaseIds = new Set(
    await prisma.notaryProcess.findMany({
      where: { status: { in: [...OPEN_CASE_STATUSES] } },
      select: { leaseContractId: true },
    }).then((x) => x.map((i) => i.leaseContractId)),
  )

  const riskyLeaseIds = new Set(overdueRows.map((x) => x.leaseContractId))
  let riskliKiraci = 0
  for (const leaseId of riskyLeaseIds) {
    if (!activeCaseLeaseIds.has(leaseId)) riskliKiraci += 1
  }

  let yaklasanDurusma = 0
  let tahsilBekleyenToplam = 0
  for (const c of openCases) {
    const debt = asNumber(c.debtAmount)
    const collected = asNumber(c.collectedAmount)
    tahsilBekleyenToplam += Math.max(0, debt - collected)
    if (c.periodStartDate && (c.lastPaymentDueDays || 0) > 0) {
      const due = new Date(c.periodStartDate.getTime() + (c.lastPaymentDueDays || 0) * 24 * 60 * 60 * 1000)
      if (due >= now && due <= upcomingEdge) yaklasanDurusma += 1
    }
  }

  const totalLegalExpense = legalExpenses.reduce((s, e) => s + asNumber(e.netAmount), 0)

  return {
    aktifDava: openCases.length,
    riskliKiraci,
    buAyAcilan: openedThisMonth,
    yaklasanDurusma,
    tahsilBekleyenToplam,
    toplamHukukiMasraf: totalLegalExpense,
  }
}

async function buildRiskList(params: URLSearchParams) {
  const q = (params.get('q') || '').trim().toLowerCase()
  const offset = Math.max(0, Number(params.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(params.get('limit') || 25)))
  const riskMin = Math.max(0, Math.min(100, Number(params.get('riskMin') || 0)))

  const overdueRows = await prisma.rentCollection.findMany({
    where: { status: 'OVERDUE', remainingAmount: { gt: 0 }, delayDays: { gte: 20 } },
    include: {
      leaseTracking: {
        include: {
          property: { select: { id: true, title: true } },
          tenantCari: { select: { id: true, name: true } },
          leaseContract: { select: { id: true, contractNo: true } },
          subscriptions: { select: { hasDebt: true, debtAmount: true } },
          siteTrackings: { include: { dues: { where: { status: 'OVERDUE' }, select: { expectedDue: true, paidAmount: true } } } },
        },
      },
    },
    orderBy: [{ delayDays: 'desc' }, { updatedAt: 'desc' }],
    take: 400,
  })

  const grouped = new Map<string, any>()
  for (const row of overdueRows) {
    const tr = row.leaseTracking
    if (!tr) continue
    const key = tr.leaseContractId
    const g = grouped.get(key) || {
      leaseContractId: tr.leaseContractId,
      kiraciId: tr.tenantCariId,
      kiraci: tr.tenantCari?.name || '—',
      tasinmaz: tr.property?.title || '—',
      odenmeyenKira: 0,
      kacAydirOdemedi: 0,
      hasSiteDebt: false,
      hasSubscriptionDebt: false,
      leaseContractNo: tr.leaseContract?.contractNo || null,
    }
    g.odenmeyenKira += asNumber(row.remainingAmount)
    g.kacAydirOdemedi = Math.max(g.kacAydirOdemedi, Math.max(1, Math.ceil((row.delayDays || 0) / 30)))
    g.hasSiteDebt = g.hasSiteDebt || tr.siteTrackings.some((s) => s.dues.some((d) => asNumber(d.expectedDue) > asNumber(d.paidAmount)))
    g.hasSubscriptionDebt = g.hasSubscriptionDebt || tr.subscriptions.some((s) => s.hasDebt || asNumber(s.debtAmount) > 0)
    grouped.set(key, g)
  }

  const openLeaseIds = new Set(
    await prisma.notaryProcess.findMany({
      where: { status: { in: [...OPEN_CASE_STATUSES] } },
      select: { leaseContractId: true },
    }).then((x) => x.map((i) => i.leaseContractId)),
  )

  let list = Array.from(grouped.values())
    .filter((x) => !openLeaseIds.has(x.leaseContractId))
    .map((x) => {
      const delayDays = x.kacAydirOdemedi * 30
      const riskSkoru = computeRiskScore(delayDays, x.odenmeyenKira, x.hasSiteDebt, x.hasSubscriptionDebt)
      let onerilenAksiyon = 'Telefon görüşmesi'
      if (x.kacAydirOdemedi >= 2) onerilenAksiyon = 'Noter ihtarı'
      if (x.kacAydirOdemedi >= 3 || riskSkoru >= 75) onerilenAksiyon = 'Davaya çevir'
      return {
        ...x,
        riskSkoru,
        onerilenAksiyon,
      }
    })
    .filter((x) => x.riskSkoru >= riskMin)

  if (q) {
    list = list.filter((x) => {
      const src = `${x.kiraci} ${x.tasinmaz} ${x.leaseContractNo || ''}`.toLowerCase()
      return src.includes(q)
    })
  }

  list.sort((a, b) => b.riskSkoru - a.riskSkoru)
  const total = list.length
  return { list: list.slice(offset, offset + limit), total }
}

async function buildCaseList(params: URLSearchParams, tab: ModuleTab) {
  const q = (params.get('q') || '').trim()
  const status = (params.get('status') || '').trim()
  const caseType = (params.get('caseType') || '').trim().toUpperCase()
  const lawyerId = (params.get('lawyerId') || '').trim()
  const offset = Math.max(0, Number(params.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(params.get('limit') || 25)))

  const where: Record<string, unknown> = {}
  if (tab === 'ACTIVE') where.status = { in: [...OPEN_CASE_STATUSES] }
  if (tab === 'RESOLVED') where.status = { in: [...RESOLVED_CASE_STATUSES] }
  if (status && ALL_CASE_STATUSES.includes(status as (typeof ALL_CASE_STATUSES)[number])) where.status = status
  if (lawyerId) where.responsibleUserId = lawyerId
  if (q) {
    where.OR = [
      { journalNo: { contains: q, mode: 'insensitive' } },
      { leaseContract: { contractNo: { contains: q, mode: 'insensitive' } } },
      { property: { title: { contains: q, mode: 'insensitive' } } },
      { tenantCari: { name: { contains: q, mode: 'insensitive' } } },
      { notaryName: { contains: q, mode: 'insensitive' } },
    ]
  }

  const [rows, total] = await Promise.all([
    prisma.notaryProcess.findMany({
      where,
      include: {
        leaseContract: { select: { id: true, contractNo: true, currency: true } },
        property: { select: { id: true, title: true } },
        tenantCari: { select: { id: true, name: true } },
        responsibleUser: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
      skip: offset,
      take: limit,
    }),
    prisma.notaryProcess.count({ where }),
  ])

  const ids = rows.map((x) => x.id)
  const expenseTx = ids.length
    ? await prisma.cashTransaction.findMany({
        where: {
          transactionType: 'GIDER',
          description: { contains: '[DAVA:' },
        },
        select: { description: true, netAmount: true },
      })
    : []
  const expensesByCase: Record<string, number> = {}
  for (const tx of expenseTx) {
    const caseId = extractCaseTag(tx.description)
    if (!caseId || !ids.includes(caseId)) continue
    expensesByCase[caseId] = (expensesByCase[caseId] || 0) + asNumber(tx.netAmount)
  }

  let list = rows.map((x) => {
    const debt = asNumber(x.debtAmount)
    const collected = asNumber(x.collectedAmount)
    const caseTypeMapped = mapProcessToCaseType(x.processType)
    const meta = parseMeta(x.legalBasis)
    const expenseTotal = expensesByCase[x.id] || 0
    const riskSkoru = computeRiskScore(x.lastPaymentDueDays || 0, Math.max(0, debt - collected), false, false)
    const lawyerName = x.responsibleUser
      ? ([x.responsibleUser.firstName, x.responsibleUser.lastName].filter(Boolean).join(' ') || x.responsibleUser.email)
      : 'Atanmadı'

    const nextHearingDate = x.periodStartDate && (x.lastPaymentDueDays || 0) > 0
      ? new Date(x.periodStartDate.getTime() + (x.lastPaymentDueDays || 0) * 24 * 60 * 60 * 1000)
      : null

    const result = meta.RESULT || (x.status === 'CLOSED' ? 'UZLASMA' : collected >= debt && debt > 0 ? 'KAZANDI' : 'UZLASMA')
    const tahliyeOldu = meta.EVICTED === '1' || meta.EVICTED === 'TRUE'
    const nextHearingFromMeta = meta.NEXT_HEARING ? new Date(meta.NEXT_HEARING) : null
    const nextHearing = nextHearingFromMeta && !Number.isNaN(nextHearingFromMeta.getTime()) ? nextHearingFromMeta : nextHearingDate

    return {
      id: x.id,
      davaNo: buildCaseNo(x),
      kiraci: x.tenantCari?.name || '—',
      tasinmaz: x.property?.title || '—',
      tur: caseTypeMapped,
      acilisTarihi: x.createdAt,
      sonrakiDurusma: nextHearing,
      avukat: lawyerName,
      avukatId: x.responsibleUserId,
      riskSkoru,
      durum: x.status,
      tahliyeSureci: caseTypeMapped === 'TAHLIYE',
      tahsilBekleyen: Math.max(0, debt - collected),
      tahsilEdilen: collected,
      masraf: expenseTotal,
      sonuc: result,
      tahliyeOldu,
      net: collected - expenseTotal,
    }
  })

  if (caseType && ['TAHLIYE', 'ICRA', 'ALACAK', 'TESPIT'].includes(caseType)) {
    list = list.filter((x) => x.tur === caseType)
  }

  return { list, total }
}

async function buildExpenseList(params: URLSearchParams) {
  const q = (params.get('q') || '').trim()
  const offset = Math.max(0, Number(params.get('offset') || 0))
  const limit = Math.min(100, Math.max(10, Number(params.get('limit') || 25)))
  const from = params.get('from')
  const to = params.get('to')

  const where: Record<string, unknown> = {
    transactionType: 'GIDER',
    description: { contains: '[DAVA:' },
  }
  if (from || to) {
    where.transactionDate = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
    }
  }
  if (q) {
    where.OR = [
      { description: { contains: q, mode: 'insensitive' } },
    ]
  }

  const [rows, total] = await Promise.all([
    prisma.cashTransaction.findMany({
      where,
      orderBy: [{ transactionDate: 'desc' }],
      include: {
        account: { select: { id: true, name: true } },
        cashCari: { select: { id: true, name: true } },
      },
      skip: offset,
      take: limit,
    }),
    prisma.cashTransaction.count({ where }),
  ])

  const caseIds = Array.from(new Set(rows.map((x) => extractCaseTag(x.description)).filter(Boolean) as string[]))
  const caseMap = new Map(
    caseIds.length
      ? (await prisma.notaryProcess.findMany({
          where: { id: { in: caseIds } },
          include: {
            leaseContract: { select: { contractNo: true } },
            responsibleUser: { select: { firstName: true, lastName: true, email: true } },
          },
        })).map((x) => [x.id, x])
      : [],
  )

  const list = rows.map((r) => {
    const caseId = extractCaseTag(r.description)
    const dava = caseId ? caseMap.get(caseId) : null
    return {
      id: r.id,
      caseId,
      dava: dava ? buildCaseNo({ id: dava.id, journalNo: dava.journalNo, createdAt: dava.createdAt }) : '—',
      tarih: r.transactionDate,
      tur: 'HUKUKI_MASRAF',
      avukat: dava?.responsibleUser
        ? ([dava.responsibleUser.firstName, dava.responsibleUser.lastName].filter(Boolean).join(' ') || dava.responsibleUser.email)
        : '—',
      aciklama: r.description,
      tutar: asNumber(r.netAmount),
      hesap: r.account?.name || '—',
    }
  })

  const toplam = list.reduce((s, i) => s + i.tutar, 0)
  return { list, total, toplam }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tab = ((searchParams.get('tab') || 'ACTIVE').toUpperCase() as ModuleTab)
    const selectedTab: ModuleTab = ['ACTIVE', 'RISK', 'RESOLVED', 'EXPENSE'].includes(tab) ? tab : 'ACTIVE'

    const [summary, payload] = await Promise.all([
      buildSummary(),
      selectedTab === 'RISK'
        ? buildRiskList(searchParams)
        : selectedTab === 'EXPENSE'
          ? buildExpenseList(searchParams)
          : buildCaseList(searchParams, selectedTab),
    ])

    return NextResponse.json({
      tab: selectedTab,
      summary,
      ...payload,
    })
  } catch (error) {
    console.error('Kira dava list error:', error)
    return NextResponse.json({ error: 'Dava listesi alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action || '')

    if (!['RISK_TO_CASE', 'CREATE_CASE'].includes(action)) return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })

    const leaseContractId = body?.leaseContractId ? String(body.leaseContractId) : null
    if (!leaseContractId) return NextResponse.json({ error: 'Sözleşme zorunlu' }, { status: 400 })

    const caseType = (String(body?.caseType || 'ICRA').toUpperCase() as CaseType)
    const mappedType: CaseType = ['TAHLIYE', 'ICRA', 'ALACAK', 'TESPIT'].includes(caseType) ? caseType : 'ICRA'

    const existingOpen = await prisma.notaryProcess.findFirst({
      where: { leaseContractId, status: { in: [...OPEN_CASE_STATUSES] } },
      select: { id: true },
    })
    if (existingOpen) return NextResponse.json({ error: 'Bu sözleşme için açık dava zaten var' }, { status: 400 })

    const contract = await prisma.leaseContract.findUnique({ where: { id: leaseContractId } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const overdue = await prisma.rentCollection.aggregate({
      where: { leaseContractId, status: 'OVERDUE' },
      _sum: { remainingAmount: true },
    })
    const debtFromOverdue = asNumber(overdue._sum.remainingAmount)
    const debtAmount = body?.debtAmount != null ? asNumber(body.debtAmount) : debtFromOverdue
    const nextHearingDate = body?.nextHearingDate ? new Date(String(body.nextHearingDate)) : null
    const statusFromBody = body?.status ? String(body.status) : null
    const status = statusFromBody && ALL_CASE_STATUSES.includes(statusFromBody as (typeof ALL_CASE_STATUSES)[number])
      ? statusFromBody
      : action === 'CREATE_CASE' ? 'DRAFT' : 'LEGAL_PROCESS_STARTED'

    const legalBasis = upsertMeta(
      [
        `@@CASE_TYPE:${mappedType}`,
        '@@RESULT:PENDING',
        '@@EVICTED:0',
      ].join('\n'),
      nextHearingDate && !Number.isNaN(nextHearingDate.getTime())
        ? { NEXT_HEARING: nextHearingDate.toISOString().slice(0, 10) }
        : {},
    )

    const extraMetaUpdates: Record<string, string> = {}
    if (body?.courtName) extraMetaUpdates.COURT = String(body.courtName)
    if (body?.fileNo) extraMetaUpdates.FILE_NO = String(body.fileNo)
    if (body?.deliveryMethod) extraMetaUpdates.DELIVERY = String(body.deliveryMethod)

    const created = await prisma.notaryProcess.create({
      data: {
        propertyId: contract.propertyId,
        leaseContractId: contract.id,
        tenantCariId: contract.tenantCariId,
        landlordCariId: contract.landlordCariId,
        responsibleUserId: body?.lawyerId ? String(body.lawyerId) : null,
        processType: mapCaseTypeToProcess(mappedType),
        warningReason: 'RENT_DELAY_30_PLUS',
        noticeDate: body?.noticeDate ? new Date(String(body.noticeDate)) : new Date(),
        status,
        debtAmount,
        periodStartDate: new Date(),
        lastPaymentDueDays: body?.lastPaymentDueDays ? Number(body.lastPaymentDueDays) : 30,
        legalEligible: action === 'RISK_TO_CASE',
        legalEligibleAt: action === 'RISK_TO_CASE' ? new Date() : null,
        legalBasis: upsertMeta(legalBasis, extraMetaUpdates),
        noticeContent: body?.note ? String(body.note) : null,
        notaryName: body?.notaryName ? String(body.notaryName) : null,
        journalNo: body?.journalNo ? String(body.journalNo) : null,
      },
      include: { leaseContract: { select: { contractNo: true } } },
    })

    return NextResponse.json({
      id: created.id,
      davaNo: buildCaseNo(created),
      leaseContractNo: created.leaseContract?.contractNo || null,
    }, { status: 201 })
  } catch (error) {
    console.error('Risk to case error:', error)
    return NextResponse.json({ error: 'Risk kaydı davaya çevrilemedi' }, { status: 500 })
  }
}
