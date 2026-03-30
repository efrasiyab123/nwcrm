import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Plan satırından fatura oluştur. Fatura contract ve cari ile bağlanır; schedule INVOICED olur. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; scheduleId: string }> }) {
  try {
    const { id: contractId, scheduleId } = await params
    const body = await req.json().catch(() => ({}))
    const { invoiceDate, dueDate } = body as { invoiceDate?: string; dueDate?: string }

    const schedule = await prisma.invoiceSchedule.findFirst({
      where: { id: scheduleId, contractId },
      include: { contract: { include: { cashCari: true } } },
    })
    if (!schedule) return NextResponse.json({ error: 'Plan satırı bulunamadı' }, { status: 404 })
    if (schedule.status === 'INVOICED' && schedule.linkedInvoiceId) return NextResponse.json({ error: 'Bu plan satırı için zaten fatura kesildi' }, { status: 400 })

    const contract = schedule.contract
    const cari = contract.cashCari
    const issueDate = invoiceDate ? new Date(invoiceDate) : new Date(schedule.plannedIssueDate)
    const payDue = dueDate ? new Date(dueDate) : new Date(schedule.plannedDueDate)
    const amount = Number(schedule.plannedAmount)
    const vatRate = contract.vatRate != null ? Number(contract.vatRate) : 18
    const vatIncluded = contract.vatIncluded
    let matrah: number
    let vat: number
    if (vatIncluded) {
      matrah = amount / (1 + vatRate / 100)
      vat = amount - matrah
    } else {
      matrah = amount
      vat = matrah * (vatRate / 100)
    }
    const tevkifat = contract.tevkifatRate != null ? vat * (Number(contract.tevkifatRate) / 10) : 0
    const totalAmount = matrah + vat - tevkifat

    const invoice = await prisma.invoice.create({
      data: {
        type: 'SATIS',
        documentType: 'EARSIV',
        invoiceDate: issueDate,
        dueDate: payDue,
        cashCariId: contract.cashCariId,
        contractId: contract.id,
        currency: contract.currency,
        vatIncluded,
        totalMatrah: matrah,
        totalDiscount: 0,
        totalVat: vat - tevkifat,
        totalTevkifat: tevkifat,
        totalAmount,
        paidAmount: 0,
        status: 'DRAFT',
        description: `Sözleşme ${contract.contractNo} - ${schedule.periodDate}`,
      },
    })

    await prisma.invoiceLineItem.create({
      data: {
        invoiceId: invoice.id,
        productName: contract.name,
        quantity: 1,
        unit: 'ADET',
        unitPrice: matrah,
        vatRate,
        tevkifatRate: contract.tevkifatRate,
        lineMatrah: matrah,
        lineVat: vat - tevkifat,
        lineTotal: totalAmount,
        sortOrder: 0,
      },
    })

    await prisma.cariLedger.create({
      data: {
        cashCariId: contract.cashCariId,
        transactionDate: issueDate,
        docType: 'INVOICE_SALES',
        docNo: null,
        description: `Sözleşme ${contract.contractNo} - Fatura`,
        debit: totalAmount,
        credit: 0,
        sourceInvoiceId: invoice.id,
      },
    })

    await prisma.invoiceSchedule.update({
      where: { id: scheduleId },
      data: { status: 'INVOICED', linkedInvoiceId: invoice.id },
    })

    return NextResponse.json({
      invoiceId: invoice.id,
      invoice: { id: invoice.id, totalAmount: Number(invoice.totalAmount), status: invoice.status },
    })
  } catch (error) {
    console.error('Schedule to invoice error:', error)
    return NextResponse.json({ error: 'Fatura oluşturulamadı' }, { status: 500 })
  }
}
