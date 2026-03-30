import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function periodNow() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const st = await prisma.leaseSiteTracking.findUnique({ where: { leaseTrackingId: id }, include: { dues: { orderBy: { period: 'desc' } } } })
    if (!st) return NextResponse.json([])
    return NextResponse.json(st.dues.map((d) => ({ ...d, expectedDue: Number(d.expectedDue), paidAmount: Number(d.paidAmount) })))
  } catch (error) {
    console.error('Site dues list error:', error)
    return NextResponse.json({ error: 'Aidat kayıtları alınamadı' }, { status: 500 })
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
    const site = await prisma.leaseSiteTracking.findUnique({ where: { leaseTrackingId: id } })
    if (!site) return NextResponse.json({ error: 'Önce site kartını kaydedin' }, { status: 400 })
    const body = await req.json().catch(() => ({}))
    const period = body.period ? String(body.period) : periodNow()
    const expectedDue = body.expectedDue ? Number(body.expectedDue) : Number(site.aylikAidatTutari || 0)
    if (!expectedDue || expectedDue <= 0) return NextResponse.json({ error: 'Beklenen aidat giriniz' }, { status: 400 })
    const exists = await prisma.siteDue.findFirst({ where: { siteTrackingId: site.id, period } })
    if (exists) return NextResponse.json({ error: 'Bu dönem için aidat kaydı var' }, { status: 400 })
    const due = await prisma.siteDue.create({
      data: {
        leaseContractId: tracking.leaseContractId,
        siteTrackingId: site.id,
        period,
        expectedDue,
        status: 'EXPECTED',
        paidAmount: 0,
      },
    })
    return NextResponse.json({ ...due, expectedDue: Number(due.expectedDue), paidAmount: Number(due.paidAmount) }, { status: 201 })
  } catch (error) {
    console.error('Site due create error:', error)
    return NextResponse.json({ error: 'Aidat kaydı eklenemedi' }, { status: 500 })
  }
}
