import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'READY_FOR_NOTARY', 'SENT', 'DELIVERED', 'RETURNED', 'PAYMENT_RECEIVED', 'LEGAL_PROCESS_STARTED', 'CLOSED'] as const

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const rec = await prisma.notaryProcess.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true } },
        leaseContract: { select: { id: true, contractNo: true, currency: true, accountId: true } },
        tenantCari: { select: { id: true, name: true, phone: true, vknTckn: true } },
        landlordCari: { select: { id: true, name: true, phone: true, vknTckn: true } },
        responsibleUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { orderBy: { versionNumber: 'desc' } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...rec,
      debtAmount: rec.debtAmount != null ? Number(rec.debtAmount) : null,
      collectedAmount: rec.collectedAmount != null ? Number(rec.collectedAmount) : null,
      penaltyAmount: rec.penaltyAmount != null ? Number(rec.penaltyAmount) : null,
    })
  } catch (error) {
    console.error('Notary get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const existing = await prisma.notaryProcess.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const dateFields = ['noticeDate', 'periodStartDate', 'paymentReceivedAt', 'legalEligibleAt']
    const numFields = ['debtAmount', 'lastPaymentDueDays', 'collectedAmount', 'penaltyAmount']
    const data: Record<string, unknown> = {}

    for (const [key, v] of Object.entries(body)) {
      if (v === undefined) continue
      if (dateFields.includes(key)) data[key] = toDate(v)
      else if (numFields.includes(key)) data[key] = v == null || v === '' ? null : Number(v)
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (['responsibleUserId', 'linkedTransactionId'].includes(key)) data[key] = v ? String(v) : null
      else if (typeof v === 'string') data[key] = v
      else if (typeof v === 'boolean') data[key] = v
    }

    const currentDebt = Number((data.debtAmount ?? existing.debtAmount) || 0)
    const currentCollected = Number((data.collectedAmount ?? existing.collectedAmount) || 0)
    const currentStatus = String(data.status || existing.status)
    if (currentCollected > 0 && currentDebt > 0 && currentCollected >= currentDebt && currentStatus !== 'CLOSED') {
      data.status = 'PAYMENT_RECEIVED'
      data.paymentReceivedAt = (data.paymentReceivedAt as Date | null) || new Date()
    }

    const updated = await prisma.notaryProcess.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Notary update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}
