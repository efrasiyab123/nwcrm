import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/**
 * Taşınmaz satış için fatura kes:
 * - Net/KDV/toplam hesapla (kdvDahil / kdvHariç)
 * - Invoice + 1 kalem oluştur
 * - CariLedger borç (PROPERTY_SALE_INVOICE)
 * - PropertySale: invoiceId, netAmount, totalVat, totalAmount, status=FATURA_KESILDI, faturaKesimTarihi
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const { invoiceDate, dueDate, series, number, documentType } = body as {
      invoiceDate?: string
      dueDate?: string
      series?: string
      number?: string
      documentType?: string
    }

    const sale = await prisma.propertySale.findUnique({
      where: { id },
      include: { property: true, cashCari: true },
    })
    if (!sale) return NextResponse.json({ error: 'Taşınmaz satış bulunamadı' }, { status: 404 })
    if (sale.invoiceId) return NextResponse.json({ error: 'Bu satış için zaten fatura kesilmiş' }, { status: 400 })
    if (sale.status === 'IPTAL') return NextResponse.json({ error: 'İptal edilmiş satış için fatura kesilemez' }, { status: 400 })

    const satisBedeli = Number(sale.satisBedeli)
    const kdvOrani = Number(sale.kdvOrani) / 100
    const kdvDahil = sale.kdvDahil
    const tevkifatOrani = sale.tevkifatOrani != null ? Number(sale.tevkifatOrani) / 100 : 0

    let net: number
    let kdv: number
    if (kdvDahil) {
      net = satisBedeli / (1 + kdvOrani)
      kdv = satisBedeli - net
    } else {
      net = satisBedeli
      kdv = net * kdvOrani
    }
    const tevkifat = kdv * tevkifatOrani
    const kdvNet = kdv - tevkifat
    const toplam = net + kdvNet

    const invDate = invoiceDate ? new Date(invoiceDate) : new Date()
    const due = dueDate ? new Date(dueDate) : (() => { const d = new Date(invDate); d.setMonth(d.getMonth() + 1); return d })()

    const invoice = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          type: 'SATIS',
          documentType: documentType || 'EARSIV',
          series: series || null,
          number: number || null,
          invoiceDate: invDate,
          dueDate: due,
          cashCariId: sale.cashCariId,
          currency: sale.currency,
          vatIncluded: kdvDahil,
          totalMatrah: net,
          totalDiscount: 0,
          totalVat: kdvNet,
          totalTevkifat: tevkifat,
          totalAmount: toplam,
          paidAmount: 0,
          status: 'ISSUED',
          vknTckn: sale.cashCari.vknTckn || null,
          vergiDairesi: sale.cashCari.vergiDairesi || null,
          description: `Taşınmaz satış - ${sale.property.title}`,
        },
      })

      await tx.cariLedger.create({
        data: {
          cashCariId: sale.cashCariId,
          transactionDate: invDate,
          docType: 'PROPERTY_SALE_INVOICE',
          docNo: [inv.series, inv.number].filter(Boolean).join('/') || inv.id.slice(-8),
          description: `Taşınmaz satış faturası - ${sale.property.title}`,
          debit: toplam,
          credit: 0,
          sourceInvoiceId: inv.id,
          sourcePropertySaleId: id,
        },
      })

      await tx.invoiceLineItem.create({
        data: {
          invoiceId: inv.id,
          productName: `Taşınmaz satış - ${sale.property.title}`,
          quantity: 1,
          unit: 'ADET',
          unitPrice: net,
          vatRate: Number(sale.kdvOrani),
          tevkifatRate: sale.tevkifatOrani != null ? Number(sale.tevkifatOrani) : null,
          lineMatrah: net,
          lineVat: kdvNet,
          lineTotal: toplam,
          sortOrder: 0,
        },
      })

      await tx.propertySale.update({
        where: { id },
        data: {
          invoiceId: inv.id,
          faturaKesimTarihi: invDate,
          netAmount: net,
          totalVat: kdvNet,
          totalAmount: toplam,
          paidAmount: 0,
          status: 'FATURA_KESILDI',
        },
      })

      return inv
    })

    const updated = await prisma.propertySale.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true } },
        cashCari: { select: { id: true, name: true } },
        invoice: { select: { id: true, series: true, number: true, totalAmount: true, paidAmount: true, status: true } },
      },
    })

    return NextResponse.json({
      ok: true,
      invoice: {
        id: invoice.id,
        series: invoice.series,
        number: invoice.number,
        totalAmount: toplam,
        paidAmount: 0,
        status: invoice.status,
      },
      propertySale: updated
        ? {
            id: updated.id,
            status: updated.status,
            netAmount: Number(updated.netAmount),
            totalVat: Number(updated.totalVat),
            totalAmount: Number(updated.totalAmount),
            paidAmount: Number(updated.paidAmount),
            invoiceId: updated.invoiceId,
          }
        : null,
    })
  } catch (error) {
    console.error('Property sale issue-invoice error:', error)
    return NextResponse.json({ error: 'Fatura kesilemedi' }, { status: 500 })
  }
}
