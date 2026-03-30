import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

type TabKey = 'ACTIVE' | 'MISSING' | 'COMPLETED' | 'ARCHIVE'

function asNumber(v: unknown) {
  const n = Number(v || 0)
  return Number.isFinite(n) ? n : 0
}

function calcMissingDocCount(contractType: string, powerStatus: string, categories: string[]) {
  const set = new Set(categories)
  let missing = 0
  if (!set.has('CONTRACT_SIGNED')) missing += 1
  if (!['HAS', 'NONE', 'EXPIRED'].includes(powerStatus)) missing += 1
  if (contractType === 'KAT_KARSILIGI') {
    if (!set.has('LAND_INVOICE') && !set.has('EXPENSE_VOUCHER')) missing += 1
  }
  return missing
}

function buildWhere(params: URLSearchParams, tab: TabKey) {
  const q = (params.get('q') || '').trim()
  const contractType = (params.get('contractType') || '').trim()
  const status = (params.get('status') || '').trim()
  const power = (params.get('power') || '').trim()
  const invoice = (params.get('invoice') || '').trim()
  const scope = (params.get('scope') || '').trim()
  const from = (params.get('from') || '').trim()
  const to = (params.get('to') || '').trim()
  const dateField = (params.get('dateField') || 'OPENED').trim().toUpperCase()

  const where: Record<string, unknown> = {}
  if (q) {
    where.OR = [
      { projectName: { contains: q, mode: 'insensitive' } },
      { ownerCustomer: { adSoyad: { contains: q, mode: 'insensitive' } } },
      { contractorCari: { name: { contains: q, mode: 'insensitive' } } },
      { parcelInfo: { contains: q, mode: 'insensitive' } },
      { property: { title: { contains: q, mode: 'insensitive' } } },
    ]
  }
  if (contractType) where.contractType = contractType
  if (status) where.status = status
  if (power) where.powerOfAttorneyStatus = power
  if (invoice) where.invoiceVoucherStatus = invoice
  if (scope) where.scope = scope
  if (from || to) {
    const targetField = dateField === 'CONTRACT' ? 'contractDate' : 'openedAt'
    where[targetField] = {
      ...(from ? { gte: new Date(from) } : {}),
      ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
    }
  }

  if (tab === 'ACTIVE') where.status = { in: ['DRAFT', 'COLLECTING', 'SIGNED', 'NOTARY', 'ON_HOLD'] }
  if (tab === 'MISSING') where.missingDocCount = { gt: 0 }
  if (tab === 'COMPLETED') where.status = 'COMPLETED'
  if (tab === 'ARCHIVE') where.status = 'ARCHIVED'
  return where
}

async function buildSummary() {
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const in7 = new Date()
  in7.setDate(in7.getDate() + 7)
  const [active, noContract, missingPoa, waitingInvoice, waitingNotary, monthOpen] = await Promise.all([
    prisma.contractorProject.count({ where: { status: { in: ['DRAFT', 'COLLECTING', 'SIGNED', 'NOTARY', 'ON_HOLD'] } } }),
    prisma.contractorProject.count({ where: { status: { in: ['DRAFT', 'COLLECTING'] } } }),
    prisma.contractorProject.count({ where: { powerOfAttorneyStatus: 'UNKNOWN' } }),
    prisma.contractorProject.count({ where: { invoiceVoucherStatus: { in: ['PENDING', 'READY'] } } }),
    prisma.contractorProject.count({ where: { status: 'NOTARY' } }),
    prisma.contractorProject.count({ where: { openedAt: { gte: monthStart } } }),
  ])
  const totalDebt = await prisma.contractorProject.aggregate({ _sum: { shareOwnerPct: true } })
  const deadline = await prisma.contractorProject.count({
    where: { status: { in: ['DRAFT', 'COLLECTING', 'SIGNED', 'NOTARY', 'ON_HOLD'] }, contractDate: { gte: now, lte: in7 } },
  })
  return {
    aktifProje: active,
    sozlesmeBekleyen: noContract,
    vekaletEksik: missingPoa,
    faturaBekleyen: waitingInvoice,
    noterBekleyen: waitingNotary,
    buAyAcilan: monthOpen,
    yediGunDeadline: deadline,
    toplamBorc: asNumber(totalDebt._sum.shareOwnerPct),
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tabRaw = (searchParams.get('tab') || 'ACTIVE').toUpperCase()
    const tab: TabKey = ['ACTIVE', 'MISSING', 'COMPLETED', 'ARCHIVE'].includes(tabRaw) ? (tabRaw as TabKey) : 'ACTIVE'
    const offset = Math.max(0, Number(searchParams.get('offset') || 0))
    const limit = Math.min(100, Math.max(10, Number(searchParams.get('limit') || 25)))
    const where = buildWhere(searchParams, tab)
    const summary = await buildSummary()

    const [rows, total] = await Promise.all([
      prisma.contractorProject.findMany({
        where,
        include: {
          ownerCustomer: { select: { id: true, adSoyad: true } },
          contractorCari: { select: { id: true, name: true } },
          property: { select: { id: true, title: true } },
          documents: { select: { category: true } },
        },
        orderBy: [{ updatedAt: 'desc' }],
        skip: offset,
        take: limit,
      }),
      prisma.contractorProject.count({ where }),
    ])

    const list = rows.map((r) => ({
      id: r.id,
      projeAdi: r.projectName,
      kapsam: r.scope,
      arsaSahibi: r.ownerCustomer?.adSoyad || '—',
      muteahhit: r.contractorCari?.name || '—',
      sozlesmeTuru: r.contractType,
      sozlesmeDurumu: r.status,
      sozlesmeTarihi: r.contractDate,
      vekaletDurumu: r.powerOfAttorneyStatus,
      faturaDurumu: r.invoiceVoucherStatus,
      eksikBelgeSayisi: calcMissingDocCount(r.contractType, r.powerOfAttorneyStatus, r.documents.map((d) => d.category)),
      sonGuncelleme: r.updatedAt,
      sorumlu: r.responsibleName || '—',
      tasinmaz: r.property?.title || '—',
      parcel: r.parcelInfo || '',
    }))

    return NextResponse.json({ tab, summary, list, total })
  } catch (error) {
    console.error('Ruhsat proje list error:', error)
    return NextResponse.json({ error: 'Proje listesi alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    if (!body?.projectName) return NextResponse.json({ error: 'Proje adı zorunlu' }, { status: 400 })
    if (!body?.contractType) return NextResponse.json({ error: 'Sözleşme türü zorunlu' }, { status: 400 })
    if (!body?.contractorCariId && !body?.contractorName) return NextResponse.json({ error: 'Müteahhit zorunlu' }, { status: 400 })

    const contractorCariId = body.contractorCariId ? String(body.contractorCariId) : null
    const contractorName = body.contractorName ? String(body.contractorName).trim() : ''
    let contractorId = contractorCariId
    if (!contractorId && contractorName) {
      const createdCari = await prisma.cashCari.create({ data: { name: contractorName, type: 'Tedarikci' } })
      contractorId = createdCari.id
    }

    const created = await prisma.contractorProject.create({
      data: {
        projectName: String(body.projectName),
        scope: body.scope === 'customer' ? 'customer' : 'portfolio',
        propertyId: body.propertyId ? String(body.propertyId) : null,
        parcelInfo: body.parcelInfo ? String(body.parcelInfo) : null,
        ownerCustomerId: body.ownerCustomerId ? String(body.ownerCustomerId) : null,
        contractorCariId: contractorId,
        contractType: String(body.contractType),
        status: body.status ? String(body.status) : 'DRAFT',
        responsibleName: body.responsibleName ? String(body.responsibleName) : null,
        note: body.note ? String(body.note) : null,
      },
    })

    await prisma.contractorProjectEvent.create({
      data: {
        projectId: created.id,
        eventType: 'FILE_CREATED',
        eventDate: new Date(),
        actorName: body.responsibleName ? String(body.responsibleName) : null,
        note: 'Dosya oluşturuldu',
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Ruhsat proje create error:', error)
    return NextResponse.json({ error: 'Proje dosyası oluşturulamadı' }, { status: 500 })
  }
}
