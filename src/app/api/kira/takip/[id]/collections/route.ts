import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthStart(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const list = await prisma.rentCollection.findMany({ where: { leaseTrackingId: id }, orderBy: { dueDate: 'desc' } })
    return NextResponse.json(list.map((r) => ({ ...r, expectedAmount: Number(r.expectedAmount), paidAmount: Number(r.paidAmount), remainingAmount: Number(r.remainingAmount), penaltyAmount: r.penaltyAmount != null ? Number(r.penaltyAmount) : null })))
  } catch (error) {
    console.error('Rent collections list error:', error)
    return NextResponse.json({ error: 'Tahsilat kayıtları alınamadı' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const tracking = await prisma.leaseTracking.findUnique({ where: { id }, include: { leaseContract: true } })
    if (!tracking) return NextResponse.json({ error: 'Takip kaydı bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const m = body.period ? new Date(`${String(body.period)}-01`) : new Date()
    const ms = monthStart(m)
    const period = monthKey(ms)
    const dueDay = Math.max(1, Math.min(28, tracking.leaseContract.paymentDay || 1))
    const dueDate = new Date(ms.getFullYear(), ms.getMonth(), dueDay)
    const expected = body.expectedAmount ? Number(body.expectedAmount) : Number(tracking.leaseContract.monthlyRent)
    const currency = body.currency ? String(body.currency) : tracking.leaseContract.currency
    const existing = await prisma.rentCollection.findFirst({ where: { leaseTrackingId: id, period } })
    if (existing) return NextResponse.json({ error: 'Bu dönem için kayıt zaten var' }, { status: 400 })

    const created = await prisma.rentCollection.create({
      data: {
        leaseTrackingId: id,
        leaseContractId: tracking.leaseContractId,
        period,
        expectedAmount: expected,
        currency,
        dueDate,
        status: 'EXPECTED',
        paidAmount: 0,
        remainingAmount: expected,
      },
    })

    await prisma.cariLedger.create({
      data: {
        cashCariId: tracking.tenantCariId,
        transactionDate: dueDate,
        docType: 'RENT_EXPECTED',
        docNo: tracking.leaseContract.contractNo,
        description: `Beklenen kira ${period}`,
        debit: expected,
        credit: 0,
      },
    })

    return NextResponse.json({ ...created, expectedAmount: Number(created.expectedAmount), paidAmount: Number(created.paidAmount), remainingAmount: Number(created.remainingAmount) }, { status: 201 })
  } catch (error) {
    console.error('Rent collections create error:', error)
    return NextResponse.json({ error: 'Tahsilat planı kaydı oluşturulamadı' }, { status: 500 })
  }
}
