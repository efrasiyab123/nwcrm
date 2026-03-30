import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFO', 'COMPLETED', 'REPORT_READY', 'DELIVERED', 'CANCELLED'] as const

/** Liste: propertyId, status, paymentStatus, cashCariId, q, sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const paymentStatus = searchParams.get('paymentStatus')
    const cashCariId = searchParams.get('cashCariId')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'request_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (paymentStatus) where.paymentStatus = paymentStatus
    if (cashCariId) where.cashCariId = cashCariId
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { cashCari: { name: { contains: q, mode: 'insensitive' } } },
        { region: { contains: q, mode: 'insensitive' } },
        { notes: { contains: q, mode: 'insensitive' } },
      ]
    }

    type Order = { requestDate?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; deadline?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ requestDate: 'desc' }]
    if (sort === 'request_asc') orderBy = [{ requestDate: 'asc' }]
    else if (sort === 'request_desc') orderBy = [{ requestDate: 'desc' }]
    else if (sort === 'created_desc') orderBy = [{ createdAt: 'desc' }]
    else if (sort === 'deadline_asc') orderBy = [{ deadline: 'asc' }]

    const list = await prisma.privateValuationRequest.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, address: true, city: true } },
        cashCari: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
      },
    })

    const serialized = list.map((r) => ({
      ...r,
      avgUnitPrice: r.avgUnitPrice != null ? Number(r.avgUnitPrice) : null,
      suggestedSaleMin: r.suggestedSaleMin != null ? Number(r.suggestedSaleMin) : null,
      suggestedSaleMax: r.suggestedSaleMax != null ? Number(r.suggestedSaleMax) : null,
      valuationAmount: r.valuationAmount != null ? Number(r.valuationAmount) : null,
      serviceFee: r.serviceFee != null ? Number(r.serviceFee) : null,
      vatRate: r.vatRate != null ? Number(r.vatRate) : null,
      totalFee: r.totalFee != null ? Number(r.totalFee) : null,
      hasDocument: r.documents.length > 0,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Private valuations list error:', error)
    return NextResponse.json({ error: 'Talep listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni özel değerleme talebi */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      requestedByType,
      cashCariId,
      customerId,
      malikAdi,
      requestDate,
      channel,
      purpose,
      priority,
      deadline,
      notes,
      assignedUserId,
      status,
      paymentStatus,
      checklistTapu,
      checklistFotograf,
      checklistKonum,
      checklistEmsal,
      region,
      emsalList,
      avgUnitPrice,
      locationScore,
      buildingAgeScore,
      transportScore,
      riskScore,
      totalScore,
      suggestedSaleMin,
      suggestedSaleMax,
      valuationAmount,
      valuationCurrency,
      valuationReason,
      preparedBy,
      approvedBy,
      serviceFee,
      vatRate,
      vatIncluded,
      totalFee,
      invoiceRequired,
      paymentMethod,
    } = body as Record<string, unknown>

    if (!propertyId || !requestDate) {
      return NextResponse.json({ error: 'Taşınmaz ve talep tarihi zorunludur' }, { status: 400 })
    }

    const type = requestedByType === 'CUSTOMER' || requestedByType === 'MALIK' ? requestedByType : 'CARI'
    if (type === 'CARI' && !cashCariId) return NextResponse.json({ error: 'Cari seçiniz veya Ekle ile yeni cari ekleyin' }, { status: 400 })
    if (type === 'CUSTOMER' && !customerId) return NextResponse.json({ error: 'Müşteri seçiniz' }, { status: 400 })
    if (type === 'MALIK' && !customerId && !malikAdi) return NextResponse.json({ error: 'Malik seçiniz veya malik adı yazınız' }, { status: 400 })

    const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })
    if (type === 'CARI') {
      const cari = await prisma.cashCari.findUnique({ where: { id: String(cashCariId) } })
      if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })
    }
    if ((type === 'CUSTOMER' || type === 'MALIK') && customerId) {
      const cust = await prisma.customer.findUnique({ where: { id: String(customerId) } })
      if (!cust) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    }

    const st = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'DRAFT'

    const req_ = await prisma.privateValuationRequest.create({
      data: {
        propertyId: String(propertyId),
        requestedByType: type,
        cashCariId: type === 'CARI' && cashCariId ? String(cashCariId) : null,
        customerId: (type === 'CUSTOMER' || type === 'MALIK') && customerId ? String(customerId) : null,
        malikAdi: type === 'MALIK' && malikAdi ? String(malikAdi).trim() : null,
        requestDate: new Date(String(requestDate)),
        channel: channel ? String(channel) : 'yuz_yuze',
        purpose: purpose ? String(purpose) : 'satis_fiyat',
        priority: priority === 'acil' ? 'acil' : 'normal',
        deadline: deadline ? new Date(String(deadline)) : null,
        notes: notes ? String(notes) : null,
        assignedUserId: assignedUserId ? String(assignedUserId) : null,
        status: st,
        paymentStatus: paymentStatus ? String(paymentStatus) : 'PAYMENT_PENDING',
        checklistTapu: !!checklistTapu,
        checklistFotograf: !!checklistFotograf,
        checklistKonum: !!checklistKonum,
        checklistEmsal: !!checklistEmsal,
        region: region ? String(region) : null,
        emsalList: emsalList ?? null,
        avgUnitPrice: avgUnitPrice != null ? Number(avgUnitPrice) : null,
        locationScore: locationScore != null ? Number(locationScore) : null,
        buildingAgeScore: buildingAgeScore != null ? Number(buildingAgeScore) : null,
        transportScore: transportScore != null ? Number(transportScore) : null,
        riskScore: riskScore != null ? Number(riskScore) : null,
        totalScore: totalScore != null ? Number(totalScore) : null,
        suggestedSaleMin: suggestedSaleMin != null ? Number(suggestedSaleMin) : null,
        suggestedSaleMax: suggestedSaleMax != null ? Number(suggestedSaleMax) : null,
        valuationAmount: valuationAmount != null ? Number(valuationAmount) : null,
        valuationCurrency: valuationCurrency === 'USD' || valuationCurrency === 'EUR' ? String(valuationCurrency) : 'TRY',
        valuationReason: valuationReason ? String(valuationReason) : null,
        preparedBy: preparedBy ? String(preparedBy) : null,
        approvedBy: approvedBy ? String(approvedBy) : null,
        serviceFee: serviceFee != null ? Number(serviceFee) : null,
        vatRate: vatRate != null ? Number(vatRate) : null,
        vatIncluded: !!vatIncluded,
        totalFee: totalFee != null ? Number(totalFee) : null,
        invoiceRequired: !!invoiceRequired,
        paymentMethod: paymentMethod ? String(paymentMethod) : null,
      },
      include: {
        property: { select: { id: true, title: true } },
        cashCari: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    return NextResponse.json({
      ...req_,
      avgUnitPrice: req_.avgUnitPrice != null ? Number(req_.avgUnitPrice) : null,
      suggestedSaleMin: req_.suggestedSaleMin != null ? Number(req_.suggestedSaleMin) : null,
      suggestedSaleMax: req_.suggestedSaleMax != null ? Number(req_.suggestedSaleMax) : null,
      valuationAmount: req_.valuationAmount != null ? Number(req_.valuationAmount) : null,
      serviceFee: req_.serviceFee != null ? Number(req_.serviceFee) : null,
      vatRate: req_.vatRate != null ? Number(req_.vatRate) : null,
      totalFee: req_.totalFee != null ? Number(req_.totalFee) : null,
    })
  } catch (error) {
    console.error('Private valuation create error:', error)
    return NextResponse.json({ error: 'Talep oluşturulamadı' }, { status: 500 })
  }
}
