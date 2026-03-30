import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

type TabKey = 'ACTIVE' | 'REMOVAL' | 'RESOLVED' | 'CREDITOR'
type AccessScope = {
  portfolio: boolean
  customer: boolean
  customerIds: string[]
}

const STATUS_ACTIVE = ['ACTIVE'] as const
const STATUS_REMOVAL = ['REMOVAL_IN_PROGRESS'] as const
const STATUS_RESOLVED = ['RESOLVED', 'CANCELLED'] as const

function asNumber(v: unknown) {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function parseMeta(text?: string | null) {
  const out: Record<string, string> = {}
  for (const raw of String(text || '').split('\n')) {
    const line = raw.trim()
    if (!line.startsWith('@@')) continue
    const i = line.indexOf(':')
    if (i <= 2) continue
    const key = line.slice(2, i).trim().toUpperCase()
    const value = line.slice(i + 1).trim()
    out[key] = value
  }
  return out
}

function upsertMeta(base: string | null | undefined, updates: Record<string, string | null | undefined>) {
  const lines = String(base || '').split('\n').map((x) => x.trim()).filter(Boolean)
  const skipKeys = new Set(
    Object.entries(updates)
      .filter(([, v]) => v !== undefined)
      .map(([k]) => k.toUpperCase()),
  )
  const kept = lines.filter((line) => {
    if (!line.startsWith('@@')) return true
    const i = line.indexOf(':')
    if (i <= 2) return true
    const key = line.slice(2, i).trim().toUpperCase()
    return !skipKeys.has(key)
  })
  for (const [k, v] of Object.entries(updates)) {
    if (v == null || String(v).trim() === '') continue
    kept.push(`@@${k.toUpperCase()}:${String(v).trim()}`)
  }
  return kept.join('\n')
}

function lienTypeLabel(v: string | null | undefined) {
  if (!v) return '—'
  if (v.startsWith('DIGER:')) return v.slice(6) || 'Diğer'
  return v
}

function canViewCustomerScope(role?: string | null) {
  const r = String(role || '').toLowerCase()
  return ['admin', 'superadmin', 'manager', 'yonetici'].includes(r)
}

function buildWhere(params: URLSearchParams, allowCustomerScope: boolean, tab: TabKey) {
  const q = (params.get('q') || '').trim()
  const scope = (params.get('scope') || '').trim().toLowerCase()
  const lienType = (params.get('lienType') || '').trim()
  const priority = (params.get('priority') || '').trim()
  const riskLevel = (params.get('riskLevel') || '').trim()
  const companyId = (params.get('companyId') || '').trim()
  const from = (params.get('from') || '').trim()
  const to = (params.get('to') || '').trim()
  const blocking = (params.get('blocking') || '').trim()
  const processKind = (params.get('processKind') || '').trim().toUpperCase()
  const status = (params.get('status') || '').trim().toUpperCase()
  const institution = (params.get('institution') || '').trim()
  const dateField = (params.get('dateField') || 'LIEN').trim().toUpperCase()

  const where: Record<string, unknown> = {}
  if (!allowCustomerScope) where.propertyScope = 'portfolio'
  if (scope && ['portfolio', 'customer'].includes(scope)) where.propertyScope = scope
  if (lienType) {
    if (lienType === 'DIGER') where.lienType = { startsWith: 'DIGER:' }
    else where.lienType = lienType
  }
  if (priority) where.priorityRank = Number(priority)
  if (riskLevel) where.riskLevel = riskLevel
  if (companyId) where.companyId = companyId
  if (blocking) where.isBlockingSale = blocking === '1'
  if (status && ['ACTIVE', 'REMOVAL_IN_PROGRESS', 'RESOLVED', 'CANCELLED'].includes(status)) where.lienStatus = status
  if (institution) where.creditorName = { contains: institution, mode: 'insensitive' }
  if (processKind) where.notes = { contains: `@@PROCESS_KIND:${processKind}` }
  if ((from || to) && dateField !== 'NOTIFICATION') {
    where.lienDate = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
    }
  }
  if (q) {
    where.OR = [
      { property: { title: { contains: q, mode: 'insensitive' } } },
      { ownerName: { contains: q, mode: 'insensitive' } },
      { owner: { adSoyad: { contains: q, mode: 'insensitive' } } },
      { creditorName: { contains: q, mode: 'insensitive' } },
      { notes: { contains: q, mode: 'insensitive' } },
    ]
  }

  if (!status) {
    if (tab === 'ACTIVE') where.lienStatus = { in: [...STATUS_ACTIVE] }
    if (tab === 'REMOVAL') where.lienStatus = { in: [...STATUS_REMOVAL] }
    if (tab === 'RESOLVED') where.lienStatus = { in: [...STATUS_RESOLVED] }
  }

  return where
}

function inRange(dateValue: string | null | undefined, from?: string, to?: string) {
  if (!dateValue) return false
  const d = new Date(dateValue)
  if (Number.isNaN(d.getTime())) return false
  if (from) {
    const f = new Date(from)
    if (Number.isNaN(f.getTime())) return false
    if (d < f) return false
  }
  if (to) {
    const t = new Date(`${to}T23:59:59`)
    if (Number.isNaN(t.getTime())) return false
    if (d > t) return false
  }
  return true
}

function buildWhereWithAccess(params: URLSearchParams, access: AccessScope, tab: TabKey) {
  const where = buildWhere(params, access.customer, tab) as Record<string, unknown>
  const scope = (params.get('scope') || '').trim().toLowerCase()
  if (!access.portfolio && !access.customer) return { id: '__NO_ACCESS__' }

  if (!access.portfolio && access.customer) {
    where.propertyScope = 'customer'
    if (access.customerIds.length > 0) where.ownerId = { in: access.customerIds }
    return where
  }

  if (access.portfolio && !access.customer) {
    where.propertyScope = 'portfolio'
    return where
  }

  if (scope === 'customer' && access.customerIds.length > 0) {
    where.ownerId = { in: access.customerIds }
  }
  return where
}

function deadlineRisk(date: Date | null | undefined, status: string) {
  if (status !== 'REMOVAL_IN_PROGRESS') return null
  if (!date) return 'ORTA'
  const ms = date.getTime() - Date.now()
  const days = Math.ceil(ms / (1000 * 60 * 60 * 24))
  if (days <= 3) return 'YUKSEK'
  if (days <= 7) return 'ORTA'
  return 'DUSUK'
}

async function buildSummary(access: AccessScope, processKind?: string) {
  const scopeFilter = access.portfolio && access.customer
    ? {}
    : access.portfolio
      ? { propertyScope: 'portfolio' as const }
      : { propertyScope: 'customer' as const, ...(access.customerIds.length > 0 ? { ownerId: { in: access.customerIds } } : {}) }
  const kindFilter = processKind ? { notes: { contains: `@@PROCESS_KIND:${processKind}` } } : {}
  const openFilter = { lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, ...scopeFilter, ...kindFilter }
  const monthStart = new Date()
  monthStart.setDate(1)
  monthStart.setHours(0, 0, 0, 0)
  const in7Days = new Date()
  in7Days.setDate(in7Days.getDate() + 7)
  const [
    openLiens,
    activeCount,
    removalCount,
    blockingCount,
    monthAdded,
    deadline7,
    portfolioDistinct,
    customerDistinct,
    totalRemaining,
  ] = await Promise.all([
    prisma.enforcementLien.findMany({
      where: openFilter,
      select: { propertyId: true },
    }),
    prisma.enforcementLien.count({ where: { lienStatus: 'ACTIVE', ...scopeFilter } }),
    prisma.enforcementLien.count({ where: { lienStatus: 'REMOVAL_IN_PROGRESS', ...scopeFilter } }),
    prisma.enforcementLien.count({ where: { lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, isBlockingSale: true, ...scopeFilter } }),
    prisma.enforcementLien.count({ where: { lienDate: { gte: monthStart }, ...scopeFilter, ...kindFilter } }),
    prisma.enforcementLien.count({ where: { estimatedResolveAt: { gte: new Date(), lte: in7Days }, lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, ...scopeFilter, ...kindFilter } }),
    prisma.enforcementLien.findMany({ where: { lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, propertyScope: 'portfolio', ...scopeFilter, ...kindFilter }, select: { propertyId: true } }),
    prisma.enforcementLien.findMany({ where: { lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] }, propertyScope: 'customer', ...scopeFilter, ...kindFilter }, select: { propertyId: true } }),
    prisma.enforcementLien.aggregate({ where: openFilter, _sum: { remainingAmount: true } }),
  ])

  return {
    toplamHacizliTasinmaz: new Set(openLiens.map((x) => x.propertyId)).size,
    portfoyHacizli: new Set(portfolioDistinct.map((x) => x.propertyId)).size,
    musteriHacizli: new Set(customerDistinct.map((x) => x.propertyId)).size,
    aktifHacizSayisi: activeCount,
    kaldirmaSurecinde: removalCount,
    satisaEngelOlan: blockingCount,
    buAyEklenenSerhler: monthAdded,
    yediGunDeadline: deadline7,
    toplamHacizTutari: asNumber(totalRemaining._sum.remainingAmount),
  }
}

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const role = (token?.role as string) || null
    const customerIds = Array.isArray((token as any)?.customerIds) ? (token as any).customerIds.map((x: any) => String(x)) : []
    const access: AccessScope = {
      portfolio: canViewCustomerScope(role),
      customer: canViewCustomerScope(role) || customerIds.length > 0,
      customerIds,
    }
    const { searchParams } = new URL(req.url)
    const tabRaw = (searchParams.get('tab') || 'ACTIVE').toUpperCase()
    const processKind = (searchParams.get('processKind') || '').trim().toUpperCase()
    const dateField = (searchParams.get('dateField') || 'LIEN').trim().toUpperCase()
    const from = (searchParams.get('from') || '').trim()
    const to = (searchParams.get('to') || '').trim()
    const tab: TabKey = ['ACTIVE', 'REMOVAL', 'RESOLVED', 'CREDITOR'].includes(tabRaw) ? (tabRaw as TabKey) : 'ACTIVE'
    const offset = Math.max(0, Number(searchParams.get('offset') || 0))
    const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25)))

    const summary = await buildSummary(access, processKind || undefined)

    if (tab === 'CREDITOR') {
      const rows = await prisma.enforcementLien.findMany({
        where: {
          ...(access.portfolio && access.customer
            ? {}
            : access.portfolio
              ? { propertyScope: 'portfolio' }
              : { propertyScope: 'customer', ...(access.customerIds.length > 0 ? { ownerId: { in: access.customerIds } } : {}) }),
          ...(processKind ? { notes: { contains: `@@PROCESS_KIND:${processKind}` } } : {}),
          lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS', 'RESOLVED'] },
        },
        select: {
          creditorName: true,
          totalAmount: true,
          remainingAmount: true,
          lienStatus: true,
          lienDate: true,
          resolvedAt: true,
          closureDays: true,
          notes: true,
        },
      })

      const byCreditor = new Map<string, { aktif: number; total: number; totalDebt: number; sureToplam: number; sureCount: number; resolved: number; totalAll: number; ret: number }>()
      for (const r of rows) {
        const key = r.creditorName || '—'
        const meta = parseMeta(r.notes)
        const obj = byCreditor.get(key) || { aktif: 0, total: 0, totalDebt: 0, sureToplam: 0, sureCount: 0, resolved: 0, totalAll: 0, ret: 0 }
        if (r.lienStatus === 'ACTIVE' || r.lienStatus === 'REMOVAL_IN_PROGRESS') obj.aktif += 1
        obj.total += asNumber(r.remainingAmount)
        obj.totalDebt += asNumber(r.totalAmount)
        obj.totalAll += 1
        if (r.lienStatus === 'RESOLVED') obj.resolved += 1
        if (String(meta.RESULT || '').toUpperCase() === 'RET') obj.ret += 1
        if (r.closureDays && r.closureDays > 0) { obj.sureToplam += r.closureDays; obj.sureCount += 1 }
        byCreditor.set(key, obj)
      }
      const list = Array.from(byCreditor.entries()).map(([name, x]) => ({
        alacakli: name,
        aktifHaciz: x.aktif,
        toplamAlacak: x.total,
        toplamBorc: x.totalDebt,
        kaldirilanSayisi: x.resolved,
        ortalamaSure: x.sureCount ? Math.round(x.sureToplam / x.sureCount) : 0,
        kaldirmaOrani: x.totalAll ? Math.round((x.resolved / x.totalAll) * 100) : 0,
        retOrani: x.totalAll ? Math.round((x.ret / x.totalAll) * 100) : 0,
      })).sort((a, b) => b.toplamAlacak - a.toplamAlacak)
      return NextResponse.json({ tab, summary, list, total: list.length })
    }

    const where = buildWhereWithAccess(searchParams, access, tab)
    const includeShape = {
      property: { select: { id: true, title: true, companyId: true } },
      owner: { select: { id: true, adSoyad: true } },
      events: { orderBy: { eventDate: 'desc' as const }, take: 1, select: { stage: true } },
    }

    let rows: any[] = []
    let total = 0
    const needsNotificationDateFilter = dateField === 'NOTIFICATION' && (from || to)
    if (needsNotificationDateFilter) {
      const raw = await prisma.enforcementLien.findMany({
        where,
        include: includeShape,
        orderBy: [{ priorityRank: 'asc' }, { lienDate: 'desc' }],
      })
      const filtered = raw.filter((r) => inRange(parseMeta(r.notes).NOTIFICATION_DATE, from || undefined, to || undefined))
      total = filtered.length
      rows = filtered.slice(offset, offset + limit)
    } else {
      const result = await Promise.all([
        prisma.enforcementLien.findMany({
          where,
          include: includeShape,
          orderBy: [{ priorityRank: 'asc' }, { lienDate: 'desc' }],
          skip: offset,
          take: limit,
        }),
        prisma.enforcementLien.count({ where }),
      ])
      rows = result[0]
      total = result[1]
    }

    const list = rows.map((r) => ({
      meta: parseMeta(r.notes),
      id: r.id,
      tasinmaz: r.property?.title || '—',
      malik: r.owner?.adSoyad || r.ownerName || '—',
      tur: r.propertyScope,
      hacizTuru: lienTypeLabel(r.lienType),
      alacakli: r.creditorName,
      tutar: asNumber(r.totalAmount),
      kalanBorc: asNumber(r.remainingAmount),
      oncelikSirasi: r.priorityRank,
      hacizTarihi: r.lienDate,
      satsaEngel: r.isBlockingSale,
      durum: r.lienStatus,
      riskSkoru: r.riskScore,
      riskSeviyesi: r.riskLevel,
      deadlineRisk: deadlineRisk(r.estimatedResolveAt, r.lienStatus),
      asama: r.removalStage || r.events?.[0]?.stage || '—',
      basvuruTarihi: r.removalStartedAt,
      tahminiSonuc: r.estimatedResolveAt,
      tebligatTarihi: parseMeta(r.notes).NOTIFICATION_DATE || null,
      dosyaNo: parseMeta(r.notes).FILE_NO || null,
      kaldirmaTarihi: r.resolvedAt,
      sureGun: r.closureDays || null,
      masraf: 0,
      sonuc: parseMeta(r.notes).RESULT || (r.lienStatus === 'RESOLVED' ? 'KALDIRILDI' : null),
      not: parseMeta(r.notes).RESULT_NOTE || '',
    }))
    return NextResponse.json({ tab, summary, list: list.map(({ meta, ...x }) => x), total })
  } catch (error) {
    console.error('UYAP icra list error:', error)
    return NextResponse.json({ error: 'İcra kayıtları alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    if (!body?.propertyId) return NextResponse.json({ error: 'Taşınmaz zorunlu' }, { status: 400 })
    if (!body?.lienType) return NextResponse.json({ error: 'Haciz türü zorunlu' }, { status: 400 })
    if (!body?.creditorName) return NextResponse.json({ error: 'Alacaklı zorunlu' }, { status: 400 })

    const totalAmount = asNumber(body.totalAmount)
    const paidAmount = asNumber(body.paidAmount)
    const remainingAmount = Math.max(0, totalAmount - paidAmount)
    const riskScore = Math.max(0, Math.min(100, asNumber(body.riskScore || (remainingAmount / 1000) * 4 + (body.isBlockingSale ? 20 : 0))))
    const riskLevel = riskScore >= 70 ? 'YUKSEK' : riskScore >= 40 ? 'ORTA' : 'DUSUK'

    const lienTypeRaw = String(body.lienType)
    const otherLienType = body.otherLienType ? String(body.otherLienType).trim() : ''
    const finalLienType = lienTypeRaw === 'DIGER' && otherLienType ? `DIGER:${otherLienType}` : lienTypeRaw

    const processKindRaw = body.processKind ? String(body.processKind).toUpperCase() : ''
    const processKind = processKindRaw === 'IDARI' ? 'IDARI' : processKindRaw === 'ICRA' ? 'ICRA' : null
    const notificationDate = body.notificationDate ? String(body.notificationDate) : null
    const fileNo = body.fileNo ? String(body.fileNo) : null
    const mergedNotes = upsertMeta(body.notes ? String(body.notes) : null, {
      PROCESS_KIND: processKind,
      NOTIFICATION_DATE: notificationDate,
      FILE_NO: fileNo,
    })

    const created = await prisma.enforcementLien.create({
      data: {
        propertyId: String(body.propertyId),
        ownerId: body.ownerId ? String(body.ownerId) : null,
        ownerName: body.ownerName ? String(body.ownerName) : null,
        propertyScope: body.propertyScope === 'customer' ? 'customer' : 'portfolio',
        lienStatus: 'ACTIVE',
        lienType: finalLienType,
        creditorName: String(body.creditorName),
        creditorCariId: body.creditorCariId ? String(body.creditorCariId) : null,
        priorityRank: Math.max(1, Number(body.priorityRank || 1)),
        isBlockingSale: body.isBlockingSale !== false,
        totalAmount,
        paidAmount,
        remainingAmount,
        riskScore,
        riskLevel,
        companyId: body.companyId ? String(body.companyId) : null,
        lienDate: body.lienDate ? new Date(String(body.lienDate)) : new Date(),
        estimatedResolveAt: body.estimatedResolveAt ? new Date(String(body.estimatedResolveAt)) : null,
        notes: mergedNotes || null,
      },
    })

    await prisma.enforcementLienEvent.create({
      data: {
        lienId: created.id,
        eventType: 'LIEN_PLACED',
        stage: 'BASLATILDI',
        eventDate: created.lienDate,
        note: 'Haciz kaydı oluşturuldu',
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('UYAP icra create error:', error)
    return NextResponse.json({ error: 'İcra kaydı oluşturulamadı' }, { status: 500 })
  }
}
