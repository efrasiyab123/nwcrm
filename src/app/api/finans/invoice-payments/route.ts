import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { money } from '@/lib/crm-workflow'
export async function POST(req: NextRequest) {
  try {
    const { receiptId, allocations } = await req.json()
    if (typeof receiptId !== 'string' || !Array.isArray(allocations) || !allocations.length || allocations.length > 500)
      throw new Error('Makbuz ve dağıtım satırları gerekli')
    const seen = new Set<string>()
    const rows = allocations.map((a) => {
      if (typeof a?.invoiceId !== 'string' || seen.has(a.invoiceId)) throw new Error('Fatura satırları benzersiz olmalı')
      seen.add(a.invoiceId)
      const amount = money(a.amount)
      if (amount <= 0) throw new Error('Dağıtım tutarı pozitif olmalı')
      return { invoiceId: a.invoiceId, amount }
    })
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
      const receipt = await tx.receipt.findUnique({ where: { id: receiptId }, include: { invoicePayments: true, account: true } })
      if (!receipt || ['POSTED', 'CANCELLED'].includes(receipt.status)) throw new Error('Makbuz bulunamadı veya muhasebeleşmiş')
      if (rows.reduce((sum, r) => sum + Math.round(r.amount * 100), 0) !== Math.round(Number(receipt.amount) * 100))
        throw new Error('Dağıtım toplamı makbuz tutarına eşit olmalı')
      // Reverse the old allocation inside the same transaction before replacing it.
      for (const old of receipt.invoicePayments)
        await tx.invoice.update({ where: { id: old.invoiceId }, data: { paidAmount: { decrement: old.allocatedAmount } } })
      await tx.invoicePayment.deleteMany({ where: { receiptId } })
      await tx.cariLedger.deleteMany({ where: { sourceReceiptId: receiptId, docType: { in: ['RECEIPT', 'PAYMENT', 'PROPERTY_SALE_PAYMENT'] } } })
      for (const row of rows) {
        const inv = await tx.invoice.findUnique({ where: { id: row.invoiceId } })
        if (
          !inv ||
          inv.cashCariId !== receipt.cashCariId ||
          inv.currency !== receipt.account.currency ||
          inv.type !== (receipt.type === 'TAHSILAT' ? 'SATIS' : 'ALIS') ||
          ['CANCELLED', 'REFUNDED'].includes(inv.status)
        )
          throw new Error('Fatura geçersiz veya farklı cariye ait')
        if (Math.round((Number(inv.paidAmount) + row.amount) * 100) > Math.round(Number(inv.totalAmount) * 100))
          throw new Error('Dağıtım faturanın kalan tutarını aşıyor')
        await tx.invoicePayment.create({ data: { receiptId, invoiceId: inv.id, allocatedAmount: row.amount } })
        await tx.invoice.update({ where: { id: inv.id }, data: { paidAmount: { increment: row.amount } } })
        const sale = await tx.propertySale.findUnique({ where: { invoiceId: inv.id }, select: { id: true } })
        await tx.cariLedger.create({
          data: {
            cashCariId: inv.cashCariId,
            transactionDate: receipt.receiptDate,
            docType: receipt.type === 'TAHSILAT' ? (sale ? 'PROPERTY_SALE_PAYMENT' : 'RECEIPT') : 'PAYMENT',
            docNo: receipt.receiptNo,
            description: receipt.description,
            debit: 0,
            credit: row.amount,
            sourceReceiptId: receiptId,
            ...(sale ? { sourcePropertySaleId: sale.id } : {}),
          },
        })
      }
      for (const id of new Set([...receipt.invoicePayments.map((p) => p.invoiceId), ...rows.map((r) => r.invoiceId)])) {
        const inv = await tx.invoice.findUniqueOrThrow({ where: { id } })
        const paid = Number(inv.paidAmount),
          total = Number(inv.totalAmount)
        await tx.invoice.update({ where: { id }, data: { status: paid >= total ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'ISSUED' } })
        await tx.propertySale.updateMany({
          where: { invoiceId: id },
          data: { paidAmount: paid, status: paid >= total ? 'TAHSIL_EDILDI' : paid > 0 ? 'KISMI_TAHSIL_EDILDI' : 'FATURA_KESILDI' },
        })
      }
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Dağıtım kaydedilemedi' }, { status: 400 })
  }
}
