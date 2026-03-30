import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING', 'TERMINATION_PENDING', 'TERMINATED', 'CANCELLED'] as const
const CONTRACT_TYPES = ['KONUT', 'TICARI', 'DEPO', 'DIGER'] as const

async function refreshContractStatuses() {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const soon = new Date(today)
  soon.setDate(soon.getDate() + 30)

  const list = await prisma.leaseContract.findMany({
    where: { status: { notIn: ['TERMINATED', 'CANCELLED'] } },
    select: { id: true, startDate: true, endDate: true, status: true, terminationRequestDate: true },
  })

  for (const c of list) {
    let next = c.status
    if (c.terminationRequestDate) next = 'TERMINATION_PENDING'
    else if (c.endDate < today) next = 'RENEWAL_PENDING'
    else if (c.endDate >= today && c.endDate <= soon) next = 'EXPIRING_SOON'
    else if (c.startDate <= today) next = 'ACTIVE'
    else next = 'DRAFT'
    if (next !== c.status) await prisma.leaseContract.update({ where: { id: c.id }, data: { status: next } })
  }
}

async function refreshAccrualOverdues() {
  const now = new Date()
  const openRows = await prisma.leaseAccrual.findMany({
    where: { remainingBalance: { gt: 0 }, status: { in: ['OPEN', 'PARTIAL', 'OVERDUE'] } },
    select: { id: true, dueDate: true, delayDays: true, status: true },
  })
  for (const r of openRows) {
    const delay = now > r.dueDate ? Math.floor((now.getTime() - r.dueDate.getTime()) / (1000 * 60 * 60 * 24)) : 0
    const nextStatus = delay > 0 ? 'OVERDUE' : 'OPEN'
    if (delay !== (r.delayDays || 0) || nextStatus !== r.status) {
      await prisma.leaseAccrual.update({ where: { id: r.id }, data: { delayDays: delay, status: nextStatus } })
    }
  }
}

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}

export async function GET(req: NextRequest) {
  try {
    await refreshContractStatuses()
    await refreshAccrualOverdues()
    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q')?.trim()
    const status = searchParams.get('status')
    const sort = searchParams.get('sort') || 'created_desc'
    const expiredOnly = searchParams.get('expiredOnly') === '1'

    const where: Record<string, unknown> = {}
    if (status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) where.status = status
    if (expiredOnly) {
      const today = new Date()
      where.endDate = { lt: today }
    }
    if (q) {
      where.OR = [
        { contractNo: { contains: q, mode: 'insensitive' } },
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { tenantCari: { name: { contains: q, mode: 'insensitive' } } },
        { landlordCari: { name: { contains: q, mode: 'insensitive' } } },
      ]
    }

    const orderBy = sort === 'end_asc' ? [{ endDate: 'asc' as const }] : sort === 'start_desc' ? [{ startDate: 'desc' as const }] : [{ createdAt: 'desc' as const }]
    const list = await prisma.leaseContract.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true } },
        landlordCari: { select: { id: true, name: true } },
        tenantCari: { select: { id: true, name: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
      },
    })

    return NextResponse.json(list.map((x) => ({
      ...x,
      monthlyRent: Number(x.monthlyRent),
      depositAmount: x.depositAmount != null ? Number(x.depositAmount) : null,
      expectedRent: x.expectedRent != null ? Number(x.expectedRent) : 0,
      paidRent: x.paidRent != null ? Number(x.paidRent) : 0,
      remainingBalance: x.remainingBalance != null ? Number(x.remainingBalance) : 0,
      hasDocument: x.documents.length > 0,
    })))
  } catch (error) {
    console.error('Lease list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    if (!body.propertyId || !body.landlordCariId || !body.tenantCariId || !body.startDate || !body.endDate || !body.monthlyRent) {
      return NextResponse.json({ error: 'Taşınmaz, kiralayan, kiracı, başlangıç, bitiş ve kira zorunludur' }, { status: 400 })
    }

    const y = new Date().getFullYear()
    const count = await prisma.leaseContract.count({
      where: { createdAt: { gte: new Date(y, 0, 1), lte: new Date(y, 11, 31, 23, 59, 59) } },
    })
    const contractNo = `KIRA-${y}-${String(count + 1).padStart(4, '0')}`
    const startDate = new Date(String(body.startDate))
    const endDate = new Date(String(body.endDate))
    const durationMonths = body.durationMonths ? Number(body.durationMonths) : Math.max(1, (endDate.getFullYear() - startDate.getFullYear()) * 12 + (endDate.getMonth() - startDate.getMonth()))

    const created = await prisma.leaseContract.create({
      data: {
        contractNo,
        propertyId: String(body.propertyId),
        landlordCariId: String(body.landlordCariId),
        tenantCariId: String(body.tenantCariId),
        assignedUserId: body.assignedUserId ? String(body.assignedUserId) : null,
        contractType: CONTRACT_TYPES.includes(body.contractType) ? body.contractType : 'DIGER',
        startDate,
        endDate,
        durationMonths,
        autoRenewal: Boolean(body.autoRenewal),
        notes: body.notes ? String(body.notes) : null,
        monthlyRent: Number(body.monthlyRent),
        currency: body.currency ? String(body.currency) : 'TRY',
        hasVat: Boolean(body.hasVat),
        depositAmount: body.depositAmount ? Number(body.depositAmount) : null,
        paymentDay: body.paymentDay ? Number(body.paymentDay) : null,
        accountId: body.accountId ? String(body.accountId) : null,
        paymentMethod: body.paymentMethod ? String(body.paymentMethod) : null,
        increaseType: body.increaseType ? String(body.increaseType) : null,
        increaseRate: body.increaseRate ? Number(body.increaseRate) : null,
        increaseApplyDate: toDate(body.increaseApplyDate),
        status: STATUS_LIST.includes(body.status) ? body.status : 'DRAFT',
        terminationRequestDate: toDate(body.terminationRequestDate),
        terminationReason: body.terminationReason ? String(body.terminationReason) : null,
        evacuationDate: toDate(body.evacuationDate),
        depositRefundAmount: body.depositRefundAmount ? Number(body.depositRefundAmount) : null,
        depositDeductionAmount: body.depositDeductionAmount ? Number(body.depositDeductionAmount) : null,
        depositRefundDate: toDate(body.depositRefundDate),
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Lease create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
