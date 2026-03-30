import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Seçili carinin açık faturaları (kalan > 0, DRAFT/ISSUED/PARTIALLY_PAID). Makbuz ekranında kullanılır. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const type = searchParams.get('type') // SATIS -> tahsilat için, ALIS -> ödeme için

    if (!cashCariId) return NextResponse.json({ error: 'cashCariId gerekli' }, { status: 400 })

    const invoices = await prisma.invoice.findMany({
      where: {
        cashCariId,
        status: { in: ['DRAFT', 'ISSUED', 'PARTIALLY_PAID'] },
        ...(type ? { type: type as 'SATIS' | 'ALIS' } : {}),
      },
      orderBy: [{ dueDate: 'asc' }, { invoiceDate: 'asc' }],
      include: { cashCari: { select: { name: true, vknTckn: true } } },
    })

    const list = invoices.map((inv) => {
      const total = Number(inv.totalAmount)
      const paid = Number(inv.paidAmount)
      const remaining = total - paid
      return {
        id: inv.id,
        series: inv.series,
        number: inv.number,
        invoiceDate: inv.invoiceDate,
        dueDate: inv.dueDate,
        totalAmount: total,
        paidAmount: paid,
        remaining,
        status: inv.status,
        type: inv.type,
        cashCari: inv.cashCari,
      }
    }).filter((inv) => inv.remaining > 0)

    return NextResponse.json(list)
  } catch (error) {
    console.error('Open invoices by cari error:', error)
    return NextResponse.json({ error: 'Açık faturalar alınamadı' }, { status: 500 })
  }
}
