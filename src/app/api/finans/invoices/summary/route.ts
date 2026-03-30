import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Fatura dashboard özeti: açık satış/alış adet+tutar, vadesi geçen, bu ay KDV, tahsil edilen. */
export async function GET(req: NextRequest) {
  try {
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const invoices = await prisma.invoice.findMany({
      where: { status: { notIn: ['CANCELLED', 'REFUNDED'] } },
      select: {
        type: true,
        totalAmount: true,
        paidAmount: true,
        dueDate: true,
        invoiceDate: true,
        totalVat: true,
      },
    })

    let openSatisCount = 0
    let openSatisTutar = 0
    let openAlisCount = 0
    let openAlisTutar = 0
    let vadesiGecenAlacak = 0
    let vadesiGecenBorç = 0
    let buAySatisKdv = 0
    let buAyAlisKdv = 0
    let buAyTahsilEdilen = 0
    let buAyTahsilEdilecek = 0

    const thisYear = today.getFullYear()
    const thisMonth = today.getMonth()

    for (const inv of invoices) {
      const total = Number(inv.totalAmount)
      const paid = Number(inv.paidAmount)
      const remaining = total - paid
      const due = new Date(inv.dueDate)
      due.setHours(0, 0, 0, 0)
      const invDate = new Date(inv.invoiceDate)
      const vat = Number(inv.totalVat)

      if (inv.type === 'SATIS') {
        if (remaining > 0) {
          openSatisCount++
          openSatisTutar += remaining
          if (due < today) vadesiGecenAlacak += remaining
          if (invDate.getFullYear() === thisYear && invDate.getMonth() === thisMonth) buAyTahsilEdilecek += remaining
        }
        if (invDate.getFullYear() === thisYear && invDate.getMonth() === thisMonth) buAySatisKdv += vat
      } else {
        if (remaining > 0) {
          openAlisCount++
          openAlisTutar += remaining
          if (due < today) vadesiGecenBorç += remaining
        }
        if (invDate.getFullYear() === thisYear && invDate.getMonth() === thisMonth) buAyAlisKdv += vat
      }
    }

    const paymentsThisMonth = await prisma.invoicePayment.findMany({
      where: {
        receipt: {
          receiptDate: { gte: new Date(thisYear, thisMonth, 1), lt: new Date(thisYear, thisMonth + 1, 1) },
          type: 'TAHSILAT',
          status: 'POSTED',
        },
      },
      select: { allocatedAmount: true },
    })
    buAyTahsilEdilen = paymentsThisMonth.reduce((s, p) => s + Number(p.allocatedAmount), 0)

    return NextResponse.json({
      openSatisCount,
      openSatisTutar,
      openAlisCount,
      openAlisTutar,
      vadesiGecenAlacak,
      vadesiGecenBorç,
      buAySatisKdv,
      buAyAlisKdv,
      buAyTahsilEdilen,
      buAyTahsilEdilecek,
    })
  } catch (error) {
    console.error('Invoices summary error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
