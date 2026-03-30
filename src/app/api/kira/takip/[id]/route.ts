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
    const rec = await prisma.leaseTracking.findUnique({
      where: { id },
      include: {
        property: true,
        leaseContract: true,
        landlordCari: { select: { id: true, name: true, phone: true } },
        tenantCari: { select: { id: true, name: true, phone: true } },
        subscriptions: { include: { oldSubscriberCari: { select: { id: true, name: true } }, newSubscriberCari: { select: { id: true, name: true } }, documents: { where: { isActiveVersion: true }, orderBy: { versionNumber: 'desc' } } } },
        rentCollections: { orderBy: { dueDate: 'desc' } },
        siteTrackings: { include: { dues: { orderBy: { period: 'desc' } }, documents: { where: { isActiveVersion: true }, orderBy: { versionNumber: 'desc' } } } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const alerts: string[] = []
    const now = new Date()
    for (const s of rec.subscriptions) {
      if (s.transferDate && s.transferDate < now && s.transferStatus !== 'TRANSFERRED') alerts.push('Devir bekliyor')
      if (s.hasDebt && Number(s.debtAmount || 0) > 0) alerts.push('Borç açık')
    }
    if (rec.status === 'ENDED' && rec.subscriptions.some((s) => s.transferStatus !== 'CANCELLED')) alerts.push('Kapanış kontrolü gerekli')
    return NextResponse.json({
      ...rec,
      subscriptions: rec.subscriptions.map((s) => ({
        ...s,
        depositAmount: s.depositAmount != null ? Number(s.depositAmount) : null,
        lastInvoiceAmount: s.lastInvoiceAmount != null ? Number(s.lastInvoiceAmount) : null,
        debtAmount: s.debtAmount != null ? Number(s.debtAmount) : null,
      })),
      rentCollections: rec.rentCollections.map((r) => ({
        ...r,
        expectedAmount: Number(r.expectedAmount),
        paidAmount: Number(r.paidAmount),
        remainingAmount: Number(r.remainingAmount),
        penaltyAmount: r.penaltyAmount != null ? Number(r.penaltyAmount) : null,
      })),
      siteTrackings: rec.siteTrackings.map((st) => ({
        ...st,
        aylikAidatTutari: st.aylikAidatTutari != null ? Number(st.aylikAidatTutari) : null,
        dues: st.dues.map((d) => ({ ...d, expectedDue: Number(d.expectedDue), paidAmount: Number(d.paidAmount) })),
      })),
      alerts: Array.from(new Set(alerts)),
    })
  } catch (error) {
    console.error('Kira takip get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.leaseTracking.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    if (body.status === 'ENDED') {
      const ok = Boolean(existing.chkSubscriptionsClosed) && Boolean(existing.chkNoSubscriptionDebt) && Boolean(existing.chkNoSiteDebt) && Boolean(existing.chkDepositReturned) && Boolean(existing.chkLastRentCollected)
      if (!ok) return NextResponse.json({ error: 'Kapanış checklist tamamlanmadan ENDED yapılamaz' }, { status: 400 })
    }
    const data: Record<string, unknown> = {}
    const dateFields = ['leaseStartDate', 'leaseEndDate', 'closureCompletedAt']
    const boolFields = ['chkSubscriptionsClosed', 'chkNoSubscriptionDebt', 'chkNoSiteDebt', 'chkDepositReturned', 'chkLastRentCollected', 'closureCompleted']
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined) continue
      if (dateFields.includes(k)) data[k] = toDate(v)
      else if (boolFields.includes(k)) data[k] = Boolean(v)
      else if (['propertyId', 'leaseContractId', 'landlordCariId', 'tenantCariId'].includes(k)) data[k] = v ? String(v) : null
      else if (['status', 'notes'].includes(k) && typeof v === 'string') data[k] = v
    }
    const updated = await prisma.leaseTracking.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Kira takip update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.leaseTracking.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Kira takip delete error:', error)
    return NextResponse.json({ error: 'Kayıt silinemedi' }, { status: 500 })
  }
}
