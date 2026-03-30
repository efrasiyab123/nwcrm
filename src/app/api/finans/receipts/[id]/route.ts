import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.receipt.findUnique({
      where: { id },
      include: {
        cashCari: true,
        account: true,
        invoicePayments: { include: { invoice: true } },
      },
    })
    if (!r) return NextResponse.json({ error: 'Makbuz bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...r,
      amount: Number(r.amount),
      invoicePayments: r.invoicePayments.map((ip) => ({
        ...ip,
        allocatedAmount: Number(ip.allocatedAmount),
        invoice: { ...ip.invoice, totalAmount: Number(ip.invoice.totalAmount), paidAmount: Number(ip.invoice.paidAmount) },
      })),
    })
  } catch (error) {
    console.error('Receipt get error:', error)
    return NextResponse.json({ error: 'Makbuz alınamadı' }, { status: 500 })
  }
}
