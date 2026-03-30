import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tek fatura detay + kalemler. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inv = await prisma.invoice.findUnique({
      where: { id },
      include: {
        cashCari: { select: { id: true, name: true, vknTckn: true, vergiDairesi: true } },
        lines: { orderBy: { sortOrder: 'asc' } },
        payments: { include: { receipt: { select: { id: true, receiptNo: true, receiptDate: true, amount: true } } } },
      },
    })
    if (!inv) return NextResponse.json({ error: 'Fatura bulunamadı' }, { status: 404 })
    const serialized = {
      ...inv,
      totalMatrah: Number(inv.totalMatrah),
      totalDiscount: Number(inv.totalDiscount),
      totalVat: Number(inv.totalVat),
      totalTevkifat: Number(inv.totalTevkifat),
      totalAmount: Number(inv.totalAmount),
      paidAmount: Number(inv.paidAmount),
      lines: inv.lines.map((l) => ({
        ...l,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        discountPercent: l.discountPercent != null ? Number(l.discountPercent) : null,
        discountAmount: l.discountAmount != null ? Number(l.discountAmount) : null,
        vatRate: Number(l.vatRate),
        tevkifatRate: l.tevkifatRate != null ? Number(l.tevkifatRate) : null,
        lineMatrah: Number(l.lineMatrah),
        lineVat: Number(l.lineVat),
        lineTotal: Number(l.lineTotal),
      })),
    }
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Invoice get error:', error)
    return NextResponse.json({ error: 'Fatura alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inv = await prisma.invoice.findUnique({ where: { id } })
    if (!inv) return NextResponse.json({ error: 'Fatura bulunamadı' }, { status: 404 })
    if (inv.status === 'PAID' || inv.status === 'CANCELLED') {
      return NextResponse.json({ error: 'Bu fatura güncellenemez' }, { status: 400 })
    }
    const body = await req.json().catch(() => ({}))
    const { status, documentType, series, number, description } = body as Record<string, unknown>
    const data: Record<string, unknown> = {}
    if (status !== undefined) data.status = status
    if (documentType !== undefined) data.documentType = documentType
    if (series !== undefined) data.series = series
    if (number !== undefined) data.number = number
    if (description !== undefined) data.description = description
    const updated = await prisma.invoice.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Invoice update error:', error)
    return NextResponse.json({ error: 'Fatura güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inv = await prisma.invoice.findUnique({ where: { id } })
    if (!inv) return NextResponse.json({ error: 'Fatura bulunamadı' }, { status: 404 })
    if (Number(inv.paidAmount) > 0) {
      return NextResponse.json({ error: 'Ödeme yapılmış fatura silinemez' }, { status: 400 })
    }
    await prisma.invoice.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Invoice delete error:', error)
    return NextResponse.json({ error: 'Fatura silinemedi' }, { status: 500 })
  }
}
