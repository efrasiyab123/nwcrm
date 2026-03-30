import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING', 'TERMINATION_PENDING', 'TERMINATED', 'CANCELLED'] as const

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const rec = await prisma.leaseContract.findUnique({
      where: { id },
      include: {
        property: true,
        landlordCari: { select: { id: true, name: true, phone: true, vknTckn: true } },
        tenantCari: { select: { id: true, name: true, phone: true, vknTckn: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        account: { select: { id: true, name: true } },
        documents: { orderBy: { versionNumber: 'desc' } },
        accruals: { orderBy: { accrualMonth: 'desc' } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...rec,
      monthlyRent: Number(rec.monthlyRent),
      depositAmount: rec.depositAmount != null ? Number(rec.depositAmount) : null,
      increaseRate: rec.increaseRate != null ? Number(rec.increaseRate) : null,
      expectedRent: rec.expectedRent != null ? Number(rec.expectedRent) : 0,
      paidRent: rec.paidRent != null ? Number(rec.paidRent) : 0,
      remainingBalance: rec.remainingBalance != null ? Number(rec.remainingBalance) : 0,
      depositRefundAmount: rec.depositRefundAmount != null ? Number(rec.depositRefundAmount) : null,
      depositDeductionAmount: rec.depositDeductionAmount != null ? Number(rec.depositDeductionAmount) : null,
      accruals: rec.accruals.map((a) => ({
        ...a,
        expectedRent: Number(a.expectedRent),
        paidRent: Number(a.paidRent),
        remainingBalance: Number(a.remainingBalance),
      })),
    })
  } catch (error) {
    console.error('Lease get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.leaseContract.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const dateFields = ['startDate', 'endDate', 'increaseApplyDate', 'terminationRequestDate', 'evacuationDate', 'depositRefundDate']
    const numFields = ['durationMonths', 'monthlyRent', 'depositAmount', 'paymentDay', 'increaseRate', 'expectedRent', 'paidRent', 'remainingBalance', 'delayDays', 'depositRefundAmount', 'depositDeductionAmount']
    const boolFields = ['autoRenewal', 'hasVat']

    const data: Record<string, unknown> = {}
    for (const [key, v] of Object.entries(body)) {
      if (v === undefined) continue
      if (dateFields.includes(key)) data[key] = toDate(v)
      else if (numFields.includes(key)) data[key] = v == null || v === '' ? null : Number(v)
      else if (boolFields.includes(key)) data[key] = Boolean(v)
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (['propertyId', 'landlordCariId', 'tenantCariId', 'assignedUserId', 'accountId', 'previousContractId'].includes(key)) data[key] = v ? String(v) : null
      else if (typeof v === 'string') data[key] = v
    }

    const updated = await prisma.leaseContract.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Lease update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.leaseContract.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Lease delete error:', error)
    return NextResponse.json({ error: 'Kayıt silinemedi' }, { status: 500 })
  }
}
