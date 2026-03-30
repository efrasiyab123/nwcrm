import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subscriptionId: string }> }
) {
  try {
    const { id, subscriptionId } = await params
    const existing = await prisma.leaseSubscription.findFirst({ where: { id: subscriptionId, leaseTrackingId: id } })
    if (!existing) return NextResponse.json({ error: 'Abonelik bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const dateFields = ['transferDate', 'lastInvoiceDate']
    const numFields = ['depositAmount', 'lastInvoiceAmount', 'debtAmount']
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined) continue
      if (dateFields.includes(k)) data[k] = toDate(v)
      else if (numFields.includes(k)) data[k] = v == null || v === '' ? null : Number(v)
      else if (k === 'hasDebt') data[k] = Boolean(v)
      else if (['oldSubscriberCariId', 'newSubscriberCariId'].includes(k)) data[k] = v ? String(v) : null
      else if (typeof v === 'string') data[k] = v
    }
    const updated = await prisma.leaseSubscription.update({ where: { id: subscriptionId }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Lease subscription update error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; subscriptionId: string }> }
) {
  try {
    const { id, subscriptionId } = await params
    const existing = await prisma.leaseSubscription.findFirst({ where: { id: subscriptionId, leaseTrackingId: id } })
    if (!existing) return NextResponse.json({ error: 'Abonelik bulunamadı' }, { status: 404 })
    await prisma.leaseSubscription.delete({ where: { id: subscriptionId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Lease subscription delete error:', error)
    return NextResponse.json({ error: 'Silinemedi' }, { status: 500 })
  }
}
