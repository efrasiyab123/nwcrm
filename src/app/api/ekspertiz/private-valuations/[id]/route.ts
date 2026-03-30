import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFO', 'COMPLETED', 'REPORT_READY', 'DELIVERED', 'CANCELLED'] as const

/** Tek talep detayı */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const req_ = await prisma.privateValuationRequest.findUnique({
      where: { id },
      include: {
        property: true,
        cashCari: true,
        customer: true,
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { orderBy: { versionNumber: 'desc' } },
      },
    })
    if (!req_) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })

    return NextResponse.json({
      ...req_,
      avgUnitPrice: req_.avgUnitPrice != null ? Number(req_.avgUnitPrice) : null,
      suggestedSaleMin: req_.suggestedSaleMin != null ? Number(req_.suggestedSaleMin) : null,
      suggestedSaleMax: req_.suggestedSaleMax != null ? Number(req_.suggestedSaleMax) : null,
      valuationAmount: req_.valuationAmount != null ? Number(req_.valuationAmount) : null,
      serviceFee: req_.serviceFee != null ? Number(req_.serviceFee) : null,
      vatRate: req_.vatRate != null ? Number(req_.vatRate) : null,
      totalFee: req_.totalFee != null ? Number(req_.totalFee) : null,
      emsalList: req_.emsalList as unknown,
    })
  } catch (error) {
    console.error('Private valuation get error:', error)
    return NextResponse.json({ error: 'Talep alınamadı' }, { status: 500 })
  }
}

/** Güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.privateValuationRequest.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const scalarFields = [
      'propertyId', 'requestedByType', 'cashCariId', 'customerId', 'malikAdi', 'requestDate', 'channel', 'purpose', 'priority', 'deadline', 'notes',
      'assignedUserId', 'status', 'paymentStatus', 'checklistTapu', 'checklistFotograf', 'checklistKonum', 'checklistEmsal',
      'region', 'emsalList', 'avgUnitPrice', 'locationScore', 'buildingAgeScore', 'transportScore', 'riskScore', 'totalScore',
      'suggestedSaleMin', 'suggestedSaleMax', 'valuationAmount', 'valuationCurrency', 'valuationReason', 'preparedBy', 'approvedBy',
      'serviceFee', 'vatRate', 'vatIncluded', 'totalFee', 'invoiceRequired', 'paymentMethod', 'invoiceId', 'receiptId', 'deliveredAt',
    ]
    for (const key of scalarFields) {
      const v = body[key]
      if (v === undefined) continue
      if (key === 'requestDate' || key === 'deadline' || key === 'deliveredAt') data[key] = v ? new Date(String(v)) : null
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (['checklistTapu', 'checklistFotograf', 'checklistKonum', 'checklistEmsal', 'vatIncluded', 'invoiceRequired'].includes(key)) data[key] = !!v
      else if (key === 'emsalList') data[key] = v
      else if (['avgUnitPrice', 'suggestedSaleMin', 'suggestedSaleMax', 'valuationAmount', 'serviceFee', 'vatRate', 'totalFee'].includes(key)) data[key] = v != null ? Number(v) : null
      else if (['locationScore', 'buildingAgeScore', 'transportScore', 'riskScore', 'totalScore'].includes(key)) data[key] = v != null ? Number(v) : null
      else if (key === 'malikAdi') data[key] = v != null ? String(v).trim() || null : undefined
      else if (key === 'cashCariId' || key === 'customerId') data[key] = v === '' || v == null ? null : String(v)
      else if (typeof v === 'string' || typeof v === 'number') data[key] = v
    }

    const type = (data.requestedByType as string) ?? existing.requestedByType
    if (type === 'CARI' && (data.cashCariId === undefined ? !existing.cashCariId : !data.cashCariId)) {
      return NextResponse.json({ error: 'Cari seçiniz' }, { status: 400 })
    }
    if (type === 'CUSTOMER' && (data.customerId === undefined ? !existing.customerId : !data.customerId)) {
      return NextResponse.json({ error: 'Müşteri seçiniz' }, { status: 400 })
    }
    if (type === 'MALIK') {
      const cid = data.customerId !== undefined ? data.customerId : existing.customerId
      const malik = data.malikAdi !== undefined ? data.malikAdi : existing.malikAdi
      if (!cid && !malik) return NextResponse.json({ error: 'Malik seçiniz veya malik adı yazınız' }, { status: 400 })
    }

    const updated = await prisma.privateValuationRequest.update({ where: { id }, data })
    return NextResponse.json({
      ...updated,
      avgUnitPrice: updated.avgUnitPrice != null ? Number(updated.avgUnitPrice) : null,
      suggestedSaleMin: updated.suggestedSaleMin != null ? Number(updated.suggestedSaleMin) : null,
      suggestedSaleMax: updated.suggestedSaleMax != null ? Number(updated.suggestedSaleMax) : null,
      valuationAmount: updated.valuationAmount != null ? Number(updated.valuationAmount) : null,
      serviceFee: updated.serviceFee != null ? Number(updated.serviceFee) : null,
      vatRate: updated.vatRate != null ? Number(updated.vatRate) : null,
      totalFee: updated.totalFee != null ? Number(updated.totalFee) : null,
    })
  } catch (error) {
    console.error('Private valuation update error:', error)
    return NextResponse.json({ error: 'Talep güncellenemedi' }, { status: 500 })
  }
}

/** Sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.privateValuationRequest.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Private valuation delete error:', error)
    return NextResponse.json({ error: 'Talep silinemedi' }, { status: 500 })
  }
}
