import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dashboard: toplam alacak, toplam borç, vadesi geçmiş alacak, en borçlu 5, en riskli 5 */
export async function GET() {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const caris = await prisma.cashCari.findMany({
      where: { status: 'ACTIVE' },
      include: {
        invoices: {
          where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
        },
      },
    })

    const cariBalances: { id: string; name: string; type: string; balance: number; riskLimit: number | null; openTotal: number; overdueTotal: number }[] = []
    let totalAlacak = 0
    let totalBorç = 0
    let vadesiGecmisAlacak = 0

    for (const c of caris) {
      let debit = 0
      let credit = 0
      let openTotal = 0
      let overdueTotal = 0
      for (const inv of c.invoices) {
        const total = Number(inv.totalAmount)
        const paid = Number(inv.paidAmount)
        debit += total
        credit += paid
        const remaining = total - paid
        if (remaining > 0) {
          openTotal += remaining
          if (inv.type === 'SATIS' && new Date(inv.dueDate) < today) overdueTotal += remaining
        }
      }
      const balance = debit - credit
      if (c.type === 'Musteri' && balance > 0) totalAlacak += balance
      if (c.type === 'Tedarikci' && balance > 0) totalBorç += balance
      if (c.type === 'Musteri' && overdueTotal > 0) vadesiGecmisAlacak += overdueTotal

      cariBalances.push({
        id: c.id,
        name: c.name,
        type: c.type,
        balance,
        riskLimit: c.riskLimit != null ? Number(c.riskLimit) : null,
        openTotal,
        overdueTotal,
      })
    }

    const enBorclu5 = cariBalances
      .filter((x) => x.type === 'Musteri' && x.balance > 0)
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 5)

    const enRiskli5 = cariBalances
      .filter((x) => x.riskLimit != null && x.openTotal > x.riskLimit)
      .sort((a, b) => (b.openTotal - (b.riskLimit ?? 0)) - (a.openTotal - (a.riskLimit ?? 0)))
      .slice(0, 5)

    return NextResponse.json({
      totalAlacak,
      totalBorç,
      vadesiGecmisAlacak,
      enBorclu5,
      enRiskli5,
    })
  } catch (error) {
    console.error('Cari summary error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
