import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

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
    const list = await prisma.leaseSubscription.findMany({
      where: { leaseTrackingId: id },
      include: { oldSubscriberCari: { select: { id: true, name: true } }, newSubscriberCari: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(list.map((s) => ({ ...s, depositAmount: s.depositAmount != null ? Number(s.depositAmount) : null, lastInvoiceAmount: s.lastInvoiceAmount != null ? Number(s.lastInvoiceAmount) : null, debtAmount: s.debtAmount != null ? Number(s.debtAmount) : null })))
  } catch (error) {
    console.error('Lease subscriptions list error:', error)
    return NextResponse.json({ error: 'Abonelikler alınamadı' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const tracking = await prisma.leaseTracking.findUnique({ where: { id } })
    if (!tracking) return NextResponse.json({ error: 'Takip kaydı bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const created = await prisma.leaseSubscription.create({
      data: {
        leaseTrackingId: id,
        subscriptionType: body.subscriptionType ? String(body.subscriptionType) : 'OTHER',
        providerName: body.providerName ? String(body.providerName) : null,
        subscriptionNo: body.subscriptionNo ? String(body.subscriptionNo) : null,
        installationNo: body.installationNo ? String(body.installationNo) : null,
        meterNo: body.meterNo ? String(body.meterNo) : null,
        transferStatus: body.transferStatus ? String(body.transferStatus) : 'PENDING_TRANSFER',
        transferDate: toDate(body.transferDate),
        oldSubscriberCariId: body.oldSubscriberCariId ? String(body.oldSubscriberCariId) : null,
        newSubscriberCariId: body.newSubscriberCariId ? String(body.newSubscriberCariId) : tracking.tenantCariId,
        depositStatus: body.depositStatus ? String(body.depositStatus) : 'NONE',
        depositAmount: body.depositAmount ? Number(body.depositAmount) : null,
        lastInvoiceDate: toDate(body.lastInvoiceDate),
        lastInvoiceAmount: body.lastInvoiceAmount ? Number(body.lastInvoiceAmount) : null,
        hasDebt: Boolean(body.hasDebt),
        debtAmount: body.debtAmount ? Number(body.debtAmount) : null,
        notes: body.notes ? String(body.notes) : null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Lease subscription create error:', error)
    return NextResponse.json({ error: 'Abonelik eklenemedi' }, { status: 500 })
  }
}
