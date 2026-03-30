import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Açık faturalar (paidAmount < totalAmount), tüm cariler veya cashCariId ile */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')

    const where: { cashCariId?: string; status: Record<string, unknown> } = {
      status: { notIn: ['CANCELLED', 'REFUNDED'] },
    }
    if (cashCariId) where.cashCariId = cashCariId

    const list = await prisma.invoice.findMany({
      where,
      orderBy: [{ dueDate: 'asc' }, { invoiceDate: 'desc' }],
      include: { cashCari: { select: { id: true, name: true, type: true } } },
    })

    const openList = list.filter((inv) => Number(inv.totalAmount) > Number(inv.paidAmount))
    const serialized = openList.map((inv) => ({
      id: inv.id,
      type: inv.type,
      series: inv.series,
      number: inv.number,
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      totalAmount: Number(inv.totalAmount),
      paidAmount: Number(inv.paidAmount),
      remaining: Number(inv.totalAmount) - Number(inv.paidAmount),
      status: inv.status,
      cashCari: inv.cashCari,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Open invoices error:', error)
    return NextResponse.json({ error: 'Açık faturalar alınamadı' }, { status: 500 })
  }
}
