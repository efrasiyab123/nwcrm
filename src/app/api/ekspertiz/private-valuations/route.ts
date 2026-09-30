import { currentAccess, isAdmin } from '@/lib/access-control'
import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { buildPrivateValuationTextFilter } from '@/lib/private-valuation-query'
import { isSpkValuationStatus } from '@/lib/spk-valuation-status'

/** Liste: propertyId, status, paymentStatus, cashCariId, q, sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const paymentStatus = searchParams.get('paymentStatus')
    const cashCariId = searchParams.get('cashCariId')
    const customerId = searchParams.get('customerId')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'request_desc'
    const archiveOnly = searchParams.get('archiveOnly') === 'true'
    const includeArchived = searchParams.get('includeArchived') === 'true'

    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const where: Record<string, unknown> = isAdmin(actor.role) ? {} : { assignedUserId: actor.id }
    if (archiveOnly) where.status = 'ARCHIVED'
    else if (!includeArchived) where.status = { not: 'ARCHIVED' }
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (paymentStatus) where.paymentStatus = paymentStatus
    if (cashCariId) where.cashCariId = cashCariId
    if (customerId) where.customerId = customerId
    const textFilter = buildPrivateValuationTextFilter(q)
    if (textFilter) Object.assign(where, textFilter)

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
        documents: {
          where: { isActiveVersion: true, documentType: 'PDF_REPORT' },
          take: 1,
          omit: { fileData: true },
        },
        parentRequest: { select: { id: true, unitLabel: true, reportNo: true } },
        _count: { select: { childRequests: true } },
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
      reportNo,
      reportDate,
      propertyNature,
      unitLabel,
      scheduledDate,
      inspectionDate,
      reportData,
      propertyLabel,
    } = body as Record<string, unknown>

    if (!requestDate) {
      return NextResponse.json({ error: 'Talep tarihi zorunludur' }, { status: 400 })
    }

    const rd = reportData as { property?: { title?: string } } | null | undefined
    const label = propertyLabel ? String(propertyLabel).trim() : rd?.property?.title?.trim() || ''
    if (!propertyId && !label) {
      return NextResponse.json({ error: 'Taşınmaz tanımı zorunludur' }, { status: 400 })
    }

    const type = requestedByType === 'CUSTOMER' || requestedByType === 'MALIK' ? requestedByType : 'CARI'
    if (type === 'CARI' && !cashCariId) return NextResponse.json({ error: 'Cari seçiniz veya Ekle ile yeni cari ekleyin' }, { status: 400 })
    if (type === 'CUSTOMER' && !customerId) return NextResponse.json({ error: 'Müşteri seçiniz' }, { status: 400 })
    if (type === 'MALIK' && !customerId && !malikAdi) return NextResponse.json({ error: 'Malik seçiniz veya malik adı yazınız' }, { status: 400 })

    if (propertyId) {
      const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
      if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })
    }
    if (type === 'CARI') {
      const cari = await prisma.cashCari.findUnique({ where: { id: String(cashCariId) } })
      if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })
    }
    if ((type === 'CUSTOMER' || type === 'MALIK') && customerId) {
      const cust = await prisma.customer.findUnique({ where: { id: String(customerId) } })
      if (!cust) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    }

    const st = status && isSpkValuationStatus(String(status)) ? status : 'DRAFT'

    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const req_ = await prisma.privateValuationRequest.create({
      data: {
        propertyId: propertyId ? String(propertyId) : null,
        propertyLabel: label || null,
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
        assignedUserId: isAdmin(actor.role) ? (assignedUserId ? String(assignedUserId) : null) : actor.id,
        status: String(st),
        paymentStatus: paymentStatus ? String(paymentStatus) : 'PAYMENT_PENDING',
        checklistTapu: !!checklistTapu,
        checklistFotograf: !!checklistFotograf,
        checklistKonum: !!checklistKonum,
        checklistEmsal: !!checklistEmsal,
        region: region ? String(region) : null,
        emsalList: emsalList == null ? Prisma.DbNull : emsalList as Prisma.InputJsonValue,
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
        reportNo: reportNo ? String(reportNo) : null,
        reportDate: reportDate ? new Date(String(reportDate)) : null,
        propertyNature: propertyNature ? String(propertyNature) : 'ARSA',
        unitLabel: unitLabel ? String(unitLabel) : null,
        scheduledDate: scheduledDate ? new Date(String(scheduledDate)) : null,
        inspectionDate: inspectionDate ? new Date(String(inspectionDate)) : null,
        reportData: reportData == null ? Prisma.DbNull : reportData as Prisma.InputJsonValue,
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
