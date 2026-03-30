import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Makbuz tutarını faturalara dağıt (mutabakat). receiptId + allocations: [{ invoiceId, amount }] */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { receiptId, allocations } = body as {
      receiptId?: string
      allocations?: Array<{ invoiceId: string; amount: number }>
    }

    if (!receiptId || !Array.isArray(allocations) || allocations.length === 0) {
      return NextResponse.json({ error: 'receiptId ve allocations (dizi) zorunlu' }, { status: 400 })
    }

    const receipt = await prisma.receipt.findUnique({ where: { id: receiptId } })
    if (!receipt) return NextResponse.json({ error: 'Makbuz bulunamadı' }, { status: 404 })
    if (receipt.status === 'POSTED') {
      return NextResponse.json({ error: 'Muhasebeleşmiş makbuz üzerinde dağıtım değiştirilemez' }, { status: 400 })
    }

    const totalAlloc = allocations.reduce((s, a) => s + Number(a.amount || 0), 0)
    if (Math.abs(totalAlloc - Number(receipt.amount)) > 0.02) {
      return NextResponse.json({ error: 'Dağıtım toplamı makbuz tutarına eşit olmalı' }, { status: 400 })
    }

    await prisma.invoicePayment.deleteMany({ where: { receiptId } })

    for (const a of allocations) {
      const amt = Number(a.amount)
      if (amt <= 0) continue
      const inv = await prisma.invoice.findUnique({ where: { id: a.invoiceId } })
      if (!inv) continue
      const remaining = Number(inv.totalAmount) - Number(inv.paidAmount)
      if (amt > remaining) {
        await prisma.invoicePayment.deleteMany({ where: { receiptId } })
        return NextResponse.json({ error: `Fatura ${inv.series || ''} ${inv.number || ''} için ${amt} kalan tutarı (${remaining}) aşıyor` }, { status: 400 })
      }
      await prisma.invoicePayment.create({
        data: { invoiceId: a.invoiceId, receiptId, allocatedAmount: amt },
      })
      const linkedSale = await prisma.propertySale.findUnique({
        where: { invoiceId: a.invoiceId },
        select: { id: true },
      })
      const docTypeLedger = receipt.type === 'TAHSILAT'
        ? (linkedSale ? 'PROPERTY_SALE_PAYMENT' : 'RECEIPT')
        : 'PAYMENT'
      await prisma.cariLedger.create({
        data: {
          cashCariId: inv.cashCariId,
          transactionDate: receipt.receiptDate,
          docType: docTypeLedger,
          docNo: receipt.receiptNo || null,
          description: receipt.description || null,
          debit: 0,
          credit: amt,
          sourceReceiptId: receiptId,
          ...(linkedSale && { sourcePropertySaleId: linkedSale.id }),
        },
      })
      const newPaid = Number(inv.paidAmount) + amt
      const newStatus = newPaid >= Number(inv.totalAmount) ? 'PAID' : 'PARTIALLY_PAID'
      await prisma.invoice.update({
        where: { id: a.invoiceId },
        data: { paidAmount: newPaid, status: newStatus },
      })
      // Taşınmaz satış faturası ise satış kaydı tahsilatı güncelle (faturanın güncel paidAmount'ına göre)
      if (linkedSale) {
        const saleNewPaid = newPaid // faturanın yeni toplam tahsilatı
        const saleTotal = Number(inv.totalAmount)
        const saleStatus = saleNewPaid >= saleTotal ? 'TAHSIL_EDILDI' : 'KISMI_TAHSIL_EDILDI'
        await prisma.propertySale.update({
          where: { id: linkedSale.id },
          data: { paidAmount: saleNewPaid, status: saleStatus },
        })
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Invoice payments allocate error:', error)
    return NextResponse.json({ error: 'Dağıtım yapılamadı' }, { status: 500 })
  }
}
