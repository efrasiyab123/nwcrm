import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['ACTIVE', 'ENDED'] as const

async function refreshTrackingStatuses() {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const list = await prisma.leaseTracking.findMany({
    select: { id: true, leaseEndDate: true, status: true, closureCompleted: true },
  })
  for (const r of list) {
    const next = r.leaseEndDate < today ? 'ENDED' : 'ACTIVE'
    if (next !== r.status) {
      await prisma.leaseTracking.update({ where: { id: r.id }, data: { status: next } })
    }
  }
}

async function refreshOverdues() {
  const now = new Date()
  const collections = await prisma.rentCollection.findMany({
    where: { remainingAmount: { gt: 0 }, status: { in: ['EXPECTED', 'PARTIALLY_PAID', 'OVERDUE'] } },
    select: { id: true, dueDate: true, status: true, delayDays: true, remainingAmount: true },
  })
  for (const c of collections) {
    const delay = now > c.dueDate ? Math.floor((now.getTime() - c.dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0
    const nextStatus = Number(c.remainingAmount) > 0 && delay > 0 ? 'OVERDUE' : c.status === 'PARTIALLY_PAID' ? 'PARTIALLY_PAID' : 'EXPECTED'
    if (delay !== c.delayDays || nextStatus !== c.status) {
      await prisma.rentCollection.update({ where: { id: c.id }, data: { delayDays: delay, status: nextStatus } })
    }
  }

  const dues = await prisma.siteDue.findMany({
    where: { status: { in: ['EXPECTED', 'OVERDUE'] } },
    select: { id: true, status: true, period: true, paidAmount: true, expectedDue: true },
  }).catch(() => [])

  for (const d of dues) {
    const [y, m] = d.period.split('-').map((x) => Number(x))
    const dueDate = new Date(y, (m || 1) - 1, 28)
    const delay = now > dueDate
    const next = delay && Number(d.paidAmount) < Number(d.expectedDue) ? 'OVERDUE' : 'EXPECTED'
    if (next !== d.status) await prisma.siteDue.update({ where: { id: d.id }, data: { status: next } })
  }
}

async function ensureMonthlyCollections() {
  const now = new Date()
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const active = await prisma.leaseTracking.findMany({
    where: { status: 'ACTIVE' },
    include: { leaseContract: true },
  })
  for (const t of active) {
    const exists = await prisma.rentCollection.findFirst({ where: { leaseTrackingId: t.id, period: month } })
    if (exists) continue
    const paymentDay = Math.max(1, Math.min(28, t.leaseContract.paymentDay || 1))
    const dueDate = new Date(now.getFullYear(), now.getMonth(), paymentDay)
    const expected = Number(t.leaseContract.monthlyRent)
    await prisma.rentCollection.create({
      data: {
        leaseTrackingId: t.id,
        leaseContractId: t.leaseContractId,
        period: month,
        expectedAmount: expected,
        currency: t.leaseContract.currency,
        dueDate,
        status: dueDate < now ? 'OVERDUE' : 'EXPECTED',
        paidAmount: 0,
        remainingAmount: expected,
      },
    })
    await prisma.cariLedger.create({
      data: {
        cashCariId: t.tenantCariId,
        transactionDate: dueDate,
        docType: 'RENT_EXPECTED',
        docNo: t.leaseContract.contractNo,
        description: `Aylık beklenen kira ${month}`,
        debit: expected,
        credit: 0,
      },
    })
  }
}

export async function GET(req: NextRequest) {
  try {
    await refreshTrackingStatuses()
    await ensureMonthlyCollections()
    await refreshOverdues()
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'created_desc'

    const where: Record<string, unknown> = {}
    if (status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) where.status = status
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { leaseContract: { contractNo: { contains: q, mode: 'insensitive' } } },
        { landlordCari: { name: { contains: q, mode: 'insensitive' } } },
        { tenantCari: { name: { contains: q, mode: 'insensitive' } } },
      ]
    }

    const orderBy = sort === 'end_asc' ? [{ leaseEndDate: 'asc' as const }] : [{ createdAt: 'desc' as const }]
    const list = await prisma.leaseTracking.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true } },
        leaseContract: { select: { id: true, contractNo: true } },
        landlordCari: { select: { id: true, name: true } },
        tenantCari: { select: { id: true, name: true } },
        subscriptions: true,
        rentCollections: { where: { status: 'OVERDUE' }, select: { id: true } },
      },
    })

    const out = list.map((r) => {
      const now = new Date()
      const alerts: string[] = []
      for (const s of r.subscriptions) {
        if (s.transferDate && s.transferDate < now && s.transferStatus !== 'TRANSFERRED') alerts.push('DEVIR_BEKLIYOR')
        if (s.hasDebt && Number(s.debtAmount || 0) > 0) alerts.push('BORC_ACIK')
      }
      if (r.status === 'ENDED' && r.subscriptions.some((s) => s.transferStatus !== 'CANCELLED')) alerts.push('KAPANIS_KONTROLU')
      if (r.rentCollections.length > 0) alerts.push('OVERDUE_RENT')
      return { ...r, alerts: Array.from(new Set(alerts)), overdueCount: r.rentCollections.length }
    })
    return NextResponse.json(out)
  } catch (error) {
    console.error('Kira takip list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const leaseContractId = body.leaseContractId ? String(body.leaseContractId) : null
    if (!leaseContractId) return NextResponse.json({ error: 'Kira sözleşmesi zorunlu' }, { status: 400 })
    const contract = await prisma.leaseContract.findUnique({ where: { id: leaseContractId } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const existing = await prisma.leaseTracking.findFirst({ where: { leaseContractId } })
    if (existing) return NextResponse.json({ error: 'Bu sözleşme için takip kaydı zaten var' }, { status: 400 })

    const created = await prisma.leaseTracking.create({
      data: {
        propertyId: contract.propertyId,
        leaseContractId: contract.id,
        landlordCariId: contract.landlordCariId,
        tenantCariId: contract.tenantCariId,
        leaseStartDate: contract.startDate,
        leaseEndDate: contract.endDate,
        status: contract.endDate < new Date() ? 'ENDED' : 'ACTIVE',
        notes: body.notes ? String(body.notes) : null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Kira takip create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
