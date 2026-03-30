import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Fatura listesi (filtreler: period, cashCariId, status, type). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const status = searchParams.get('status')
    const type = searchParams.get('type') // SATIS, ALIS
    const vade = searchParams.get('vade') // gecmis, bugun, gelecek

    const where: Record<string, unknown> = {}
    if (cashCariId) where.cashCariId = cashCariId
    if (status) where.status = status
    if (type) where.type = type

    if (vade) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      if (vade === 'gecmis') where.dueDate = { lt: today }
      else if (vade === 'bugun') {
        const end = new Date(today)
        end.setDate(end.getDate() + 1)
        where.dueDate = { gte: today, lt: end }
      }
      else if (vade === 'gelecek') where.dueDate = { gte: new Date(today.getTime() + 86400000) }
    }

    const list = await prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        cashCari: { select: { id: true, name: true, vknTckn: true } },
      },
    })

    const serialized = list.map((inv) => ({
      ...inv,
      totalMatrah: Number(inv.totalMatrah),
      totalDiscount: Number(inv.totalDiscount),
      totalVat: Number(inv.totalVat),
      totalTevkifat: Number(inv.totalTevkifat),
      totalAmount: Number(inv.totalAmount),
      paidAmount: Number(inv.paidAmount),
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Invoices list error:', error)
    return NextResponse.json({ error: 'Fatura listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni fatura oluştur (kalemler body'de). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      type,
      documentType,
      series,
      number,
      invoiceDate,
      dueDate,
      cashCariId,
      currency,
      vatIncluded,
      vknTckn,
      vergiDairesi,
      description,
      lines,
    } = body as {
      type?: string
      documentType?: string
      series?: string
      number?: string
      invoiceDate?: string
      dueDate?: string
      cashCariId?: string
      currency?: string
      vatIncluded?: boolean
      vknTckn?: string
      vergiDairesi?: string
      description?: string
      lines?: Array<{
        productName: string
        quantity: number
        unit?: string
        unitPrice: number
        discountPercent?: number
        discountAmount?: number
        vatRate?: number
        tevkifatRate?: number
      }>
    }

    if (!type || !cashCariId || !invoiceDate || !dueDate) {
      return NextResponse.json({ error: 'type, cashCariId, invoiceDate, dueDate zorunlu' }, { status: 400 })
    }
    const cari = await prisma.cashCari.findUnique({ where: { id: cashCariId } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })
    if (cari.status === 'BLOCKED') {
      return NextResponse.json({ error: 'Bu cari bloke; yeni fatura kesilemez' }, { status: 400 })
    }

    const lineList = Array.isArray(lines) ? lines : []
    let totalMatrah = 0
    let totalDiscount = 0
    let totalVat = 0
    let totalTevkifat = 0

    for (let i = 0; i < lineList.length; i++) {
      const l = lineList[i]
      const qty = Number(l.quantity) || 0
      const unitPrice = Number(l.unitPrice) || 0
      const discountP = Number(l.discountPercent) || 0
      const discountA = Number(l.discountAmount) || 0
      const vatRate = Number(l.vatRate) ?? 18
      const tevkifatRate = l.tevkifatRate != null ? Number(l.tevkifatRate) : null
      const brut = qty * unitPrice
      const discount = discountA > 0 ? discountA : (brut * discountP) / 100
      const matrah = brut - discount
      const vat = matrah * (vatRate / 100)
      const tevkifat = tevkifatRate != null ? vat * (tevkifatRate / 10) : 0
      totalMatrah += matrah
      totalDiscount += discount
      totalVat += vat - tevkifat
      totalTevkifat += tevkifat
    }

    const totalAmount = totalMatrah + (totalVat + totalTevkifat)

    const invoice = await prisma.invoice.create({
      data: {
        type: type === 'ALIS' ? 'ALIS' : 'SATIS',
        documentType: documentType || 'EARSIV',
        series: series || null,
        number: number || null,
        invoiceDate: new Date(invoiceDate),
        dueDate: new Date(dueDate),
        cashCariId,
        currency: currency || 'TRY',
        vatIncluded: !!vatIncluded,
        totalMatrah,
        totalDiscount,
        totalVat,
        totalTevkifat,
        totalAmount,
        paidAmount: 0,
        status: 'DRAFT',
        vknTckn: vknTckn || null,
        vergiDairesi: vergiDairesi || null,
        description: description || null,
      },
    })

    await prisma.cariLedger.create({
      data: {
        cashCariId,
        transactionDate: new Date(invoiceDate),
        docType: type === 'ALIS' ? 'INVOICE_PURCHASE' : 'INVOICE_SALES',
        docNo: [series, number].filter(Boolean).join('/') || null,
        description: description || null,
        debit: totalAmount,
        credit: 0,
        sourceInvoiceId: invoice.id,
      },
    })

    for (let i = 0; i < lineList.length; i++) {
      const l = lineList[i]
      const qty = Number(l.quantity) || 0
      const unitPrice = Number(l.unitPrice) || 0
      const discountP = Number(l.discountPercent) || 0
      const discountA = Number(l.discountAmount) || 0
      const vatRate = Number(l.vatRate) ?? 18
      const tevkifatRate = l.tevkifatRate != null ? Number(l.tevkifatRate) : null
      const brut = qty * unitPrice
      const discount = discountA > 0 ? discountA : (brut * discountP) / 100
      const matrah = brut - discount
      const vat = matrah * (vatRate / 100)
      const tevkifat = tevkifatRate != null ? vat * (tevkifatRate / 10) : 0
      await prisma.invoiceLineItem.create({
        data: {
          invoiceId: invoice.id,
          productName: l.productName || 'Kalem',
          quantity: qty,
          unit: l.unit || 'ADET',
          unitPrice,
          discountPercent: discountP || null,
          discountAmount: discountA || null,
          vatRate,
          tevkifatRate,
          lineMatrah: matrah,
          lineVat: vat - tevkifat,
          lineTotal: matrah + vat - tevkifat,
          sortOrder: i,
        },
      })
    }

    let riskLimitExceeded = false
    if (type !== 'ALIS' && cari.riskLimit != null) {
      const otherOpen = await prisma.invoice.findMany({
        where: { cashCariId, type: 'SATIS', status: { notIn: ['CANCELLED', 'REFUNDED'] }, id: { not: invoice.id } },
      })
      const balanceBefore = otherOpen.reduce((s, inv) => s + Number(inv.totalAmount) - Number(inv.paidAmount), 0)
      if (balanceBefore + totalAmount > Number(cari.riskLimit)) riskLimitExceeded = true
    }

    return NextResponse.json({
      ...invoice,
      totalMatrah: Number(invoice.totalMatrah),
      totalAmount: Number(invoice.totalAmount),
      paidAmount: Number(invoice.paidAmount),
      riskLimitExceeded,
    })
  } catch (error) {
    console.error('Invoice create error:', error)
    return NextResponse.json({ error: 'Fatura oluşturulamadı' }, { status: 500 })
  }
}
