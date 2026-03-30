import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Taksit listesi */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({ where: { id }, select: { id: true } })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const list = await prisma.inheritanceTaxInstallment.findMany({
      where: { inheritanceId: id },
      orderBy: { installmentNo: 'asc' },
    })
    return NextResponse.json(list.map((t) => ({ ...t, amount: Number(t.amount), paidAmount: Number(t.paidAmount) })))
  } catch (error) {
    console.error('Miras tax installments list error:', error)
    return NextResponse.json({ error: 'Taksitler alınamadı' }, { status: 500 })
  }
}

/** Taksit ekle */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({ where: { id } })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const { installmentNo, dueDate, amount, paidAmount, notes } = body as Record<string, unknown>
    if (installmentNo == null || amount == null || Number(amount) <= 0) {
      return NextResponse.json({ error: 'Taksit no ve tutar zorunludur' }, { status: 400 })
    }
    const no = Number(installmentNo)
    const amt = Number(amount)
    const paid = paidAmount != null ? Number(paidAmount) : 0

    const inst = await prisma.inheritanceTaxInstallment.create({
      data: {
        inheritanceId: id,
        installmentNo: no,
        dueDate: dueDate ? new Date(String(dueDate)) : new Date(),
        amount: amt,
        paidAmount: paid,
        paidAt: paid > 0 ? new Date() : null,
        notes: notes ? String(notes) : null,
      },
    })
    return NextResponse.json({ ...inst, amount: Number(inst.amount), paidAmount: Number(inst.paidAmount) }, { status: 201 })
  } catch (error) {
    console.error('Miras tax installment create error:', error)
    return NextResponse.json({ error: 'Taksit eklenemedi' }, { status: 500 })
  }
}
