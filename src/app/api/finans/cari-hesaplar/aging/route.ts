import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Yaşlandırma raporu: 0-30, 31-60, 61-90, 90+ gün (vade bazlı açık tutar) */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const asOf = searchParams.get('asOf')
    const today = asOf ? new Date(asOf) : new Date()
    today.setHours(0, 0, 0, 0)

    const where: { cashCariId?: string; status: Record<string, unknown> } = {
      status: { notIn: ['CANCELLED', 'REFUNDED'] },
    }
    if (cashCariId) where.cashCariId = cashCariId

    const invoices = await prisma.invoice.findMany({
      where,
      include: { cashCari: { select: { id: true, name: true, type: true } } },
    })

    const buckets = { b0_30: 0, b31_60: 0, b61_90: 0, b90: 0 }
    const byCari: Record<string, { name: string; type: string; b0_30: number; b31_60: number; b61_90: number; b90: number }> = {}

    for (const inv of invoices) {
      const remaining = Number(inv.totalAmount) - Number(inv.paidAmount)
      if (remaining <= 0) continue
      const due = new Date(inv.dueDate)
      due.setHours(0, 0, 0, 0)
      const days = Math.floor((today.getTime() - due.getTime()) / 86400000)
      let key: keyof typeof buckets
      if (days <= 30) key = 'b0_30'
      else if (days <= 60) key = 'b31_60'
      else if (days <= 90) key = 'b61_90'
      else key = 'b90'
      buckets[key] += remaining
      const cid = inv.cashCariId
      if (!byCari[cid]) {
        byCari[cid] = {
          name: inv.cashCari.name,
          type: inv.cashCari.type,
          b0_30: 0,
          b31_60: 0,
          b61_90: 0,
          b90: 0,
        }
      }
      byCari[cid][key] += remaining
    }

    return NextResponse.json({
      asOf: today.toISOString().slice(0, 10),
      totals: buckets,
      byCari: Object.entries(byCari).map(([id, v]) => ({ cashCariId: id, ...v })),
    })
  } catch (error) {
    console.error('Aging error:', error)
    return NextResponse.json({ error: 'Yaşlandırma raporu alınamadı' }, { status: 500 })
  }
}
