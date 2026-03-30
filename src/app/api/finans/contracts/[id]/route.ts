import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tek sözleşme detayı (schedules, invoices, documents, reminders dahil) */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const contract = await prisma.contract.findUnique({
      where: { id },
      include: {
        cashCari: true,
        schedules: { orderBy: { plannedIssueDate: 'asc' }, include: { linkedInvoice: { select: { id: true, number: true, totalAmount: true, paidAmount: true, status: true } } } },
        documents: true,
        reminders: { orderBy: { dueDate: 'asc' } },
        invoices: { select: { id: true, number: true, invoiceDate: true, dueDate: true, totalAmount: true, paidAmount: true, status: true } },
      },
    })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const totalPlanned = contract.schedules.reduce((s, sch) => s + Number(sch.plannedAmount), 0)
    const totalInvoiced = contract.invoices.reduce((s, inv) => s + Number(inv.totalAmount), 0)
    const totalPaid = contract.invoices.reduce((s, inv) => s + Number(inv.paidAmount), 0)
    const openBalance = totalInvoiced - totalPaid
    const lastInvoiceDueDate = contract.invoices.length > 0
      ? contract.invoices.reduce((max, inv) => (inv.dueDate > max ? inv.dueDate : max), contract.invoices[0].dueDate)
      : null

    return NextResponse.json({
      ...contract,
      totalAmount: contract.totalAmount != null ? Number(contract.totalAmount) : null,
      vatRate: contract.vatRate != null ? Number(contract.vatRate) : null,
      tevkifatRate: contract.tevkifatRate != null ? Number(contract.tevkifatRate) : null,
      depositAmount: contract.depositAmount != null ? Number(contract.depositAmount) : null,
      schedules: contract.schedules.map((s) => ({
        ...s,
        plannedAmount: Number(s.plannedAmount),
        linkedInvoice: s.linkedInvoice ? { ...s.linkedInvoice, totalAmount: Number(s.linkedInvoice.totalAmount), paidAmount: Number(s.linkedInvoice.paidAmount) } : null,
      })),
      invoices: contract.invoices.map((i) => ({ ...i, totalAmount: Number(i.totalAmount), paidAmount: Number(i.paidAmount) })),
      summary: { totalPlanned, totalInvoiced, totalPaid, openBalance, lastInvoiceDueDate: lastInvoiceDueDate?.toISOString?.() ?? null },
    })
  } catch (error) {
    console.error('Contract get error:', error)
    return NextResponse.json({ error: 'Sözleşme alınamadı' }, { status: 500 })
  }
}

/** Sözleşme güncelle */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const allowed = [
      'name', 'contractType', 'cashCariId', 'startDate', 'endDate', 'status', 'currency', 'totalAmount',
      'vatIncluded', 'vatRate', 'tevkifatRate', 'invoiceWillBeIssued', 'billingPeriod', 'dueDays',
      'paymentMethod', 'lateFeeNote', 'depositAmount', 'depositReturnNote', 'notes',
    ]
    const data: Record<string, unknown> = {}
    for (const key of allowed) {
      if (body[key] === undefined) continue
      if (key === 'startDate' || key === 'endDate') data[key] = body[key] ? new Date(body[key]) : null
      else if (key === 'totalAmount' || key === 'vatRate' || key === 'tevkifatRate' || key === 'depositAmount') data[key] = body[key] != null ? Number(body[key]) : null
      else if (key === 'dueDays') data[key] = body[key] != null ? Number(body[key]) : null
      else data[key] = body[key]
    }

    const contract = await prisma.contract.update({
      where: { id },
      data,
      include: { cashCari: { select: { id: true, name: true } } },
    })
    return NextResponse.json(contract)
  } catch (error) {
    console.error('Contract update error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
