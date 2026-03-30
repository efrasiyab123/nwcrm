import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Makbuz listesi. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const type = searchParams.get('type')
    const status = searchParams.get('status')

    const where: Record<string, unknown> = {}
    if (cashCariId) where.cashCariId = cashCariId
    if (type) where.type = type
    if (status) where.status = status

    const list = await prisma.receipt.findMany({
      where,
      orderBy: { receiptDate: 'desc' },
      include: {
        cashCari: { select: { id: true, name: true } },
        account: { select: { id: true, name: true, type: true } },
        invoicePayments: { include: { invoice: { select: { id: true, number: true, series: true, totalAmount: true } } } },
      },
    })

    const serialized = list.map((r) => ({
      ...r,
      amount: Number(r.amount),
      invoicePayments: r.invoicePayments.map((ip) => ({
        ...ip,
        allocatedAmount: Number(ip.allocatedAmount),
      })),
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Receipts list error:', error)
    return NextResponse.json({ error: 'Makbuz listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni makbuz oluştur (fatura eşleştirme ayrı API'de). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { type, cashCariId, receiptNo, receiptDate, accountId, paymentMethod, amount, description } = body as Record<string, unknown>
    if (!type || !cashCariId || !receiptDate || !accountId || !paymentMethod || amount == null) {
      return NextResponse.json({ error: 'type, cashCariId, receiptDate, accountId, paymentMethod, amount zorunlu' }, { status: 400 })
    }
    const receipt = await prisma.receipt.create({
      data: {
        type: type === 'ODEME' ? 'ODEME' : 'TAHSILAT',
        cashCariId: String(cashCariId),
        receiptNo: receiptNo ? String(receiptNo) : null,
        receiptDate: new Date(String(receiptDate)),
        accountId: String(accountId),
        paymentMethod: String(paymentMethod),
        amount: Number(amount),
        description: description ? String(description) : null,
        status: 'DRAFT',
      },
    })
    return NextResponse.json({ ...receipt, amount: Number(receipt.amount) })
  } catch (error) {
    console.error('Receipt create error:', error)
    return NextResponse.json({ error: 'Makbuz oluşturulamadı' }, { status: 500 })
  }
}
