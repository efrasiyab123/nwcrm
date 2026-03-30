import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Cari ekstre: ledger kayıtları + fatura/ödeme ile birleştirilmiş, running balance */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    if (!cashCariId) return NextResponse.json({ error: 'cashCariId zorunlu' }, { status: 400 })

    const fromDate = from ? new Date(from) : new Date(0)
    const toDate = to ? new Date(to) : new Date(9999, 11, 31)

    const ledgerRows = await prisma.cariLedger.findMany({
      where: {
        cashCariId,
        transactionDate: { gte: fromDate, lte: toDate },
      },
      orderBy: { transactionDate: 'asc' },
    })

    const invoices = await prisma.invoice.findMany({
      where: {
        cashCariId,
        status: { notIn: ['CANCELLED', 'REFUNDED'] },
        invoiceDate: { gte: fromDate, lte: toDate },
      },
      include: { payments: { include: { receipt: true } } },
      orderBy: { invoiceDate: 'asc' },
    })

    type Row = { date: string; docType: string; docNo: string; description: string; debit: number; credit: number; balance: number }
    const rows: Row[] = []
    let runningBalance = 0

    const hasLedger = ledgerRows.length > 0
    if (hasLedger) {
      for (const r of ledgerRows) {
        const debit = Number(r.debit)
        const credit = Number(r.credit)
        runningBalance += debit - credit
        rows.push({
          date: r.transactionDate.toISOString().slice(0, 10),
          docType: r.docType,
          docNo: r.docNo || '',
          description: r.description || '',
          debit,
          credit,
          balance: runningBalance,
        })
      }
    } else {
      const byDate: Record<string, { debit: number; credit: number; docType: string; docNo: string; description: string }[]> = {}
      for (const inv of invoices) {
        const d = inv.invoiceDate.toISOString().slice(0, 10)
        if (!byDate[d]) byDate[d] = []
        byDate[d].push({
          debit: Number(inv.totalAmount),
          credit: 0,
          docType: inv.type === 'SATIS' ? 'INVOICE_SALES' : 'INVOICE_PURCHASE',
          docNo: [inv.series, inv.number].filter(Boolean).join('/') || '-',
          description: inv.description || '',
        })
        for (const pay of inv.payments) {
          const rDate = pay.receipt.receiptDate.toISOString().slice(0, 10)
          if (!byDate[rDate]) byDate[rDate] = []
          byDate[rDate].push({
            debit: 0,
            credit: Number(pay.allocatedAmount),
            docType: pay.receipt.type === 'TAHSILAT' ? 'RECEIPT' : 'PAYMENT',
            docNo: pay.receipt.receiptNo || '-',
            description: pay.receipt.description || '',
          })
        }
      }
      const sortedDates = Object.keys(byDate).sort()
      for (const d of sortedDates) {
        for (const r of byDate[d]) {
          runningBalance += r.debit - r.credit
          rows.push({
            date: d,
            docType: r.docType,
            docNo: r.docNo,
            description: r.description,
            debit: r.debit,
            credit: r.credit,
            balance: runningBalance,
          })
        }
      }
    }

    const lastPaymentDate = rows
      .filter((r) => r.docType === 'RECEIPT' || r.docType === 'PAYMENT')
      .reduce((max, r) => (r.date > max ? r.date : max), '')

    return NextResponse.json({ rows, lastPaymentDate: lastPaymentDate || null })
  } catch (error) {
    console.error('Cari ledger error:', error)
    return NextResponse.json({ error: 'Ekstre alınamadı' }, { status: 500 })
  }
}
