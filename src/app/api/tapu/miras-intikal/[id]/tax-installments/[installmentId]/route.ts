import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Taksit güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; installmentId: string }> }
) {
  try {
    const { id, installmentId } = await params
    const existing = await prisma.inheritanceTaxInstallment.findFirst({
      where: { id: installmentId, inheritanceId: id },
    })
    if (!existing) return NextResponse.json({ error: 'Taksit bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    if (body.dueDate !== undefined) data.dueDate = body.dueDate ? new Date(String(body.dueDate)) : existing.dueDate
    if (body.amount !== undefined) data.amount = Number(body.amount)
    if (body.paidAmount !== undefined) {
      data.paidAmount = Number(body.paidAmount)
      data.paidAt = Number(body.paidAmount) > 0 ? new Date() : null
    }
    if (body.linkedTransactionId !== undefined) data.linkedTransactionId = body.linkedTransactionId ? String(body.linkedTransactionId) : null
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null

    const updated = await prisma.inheritanceTaxInstallment.update({
      where: { id: installmentId },
      data,
    })
    return NextResponse.json({ ...updated, amount: Number(updated.amount), paidAmount: Number(updated.paidAmount) })
  } catch (error) {
    console.error('Miras tax installment update error:', error)
    return NextResponse.json({ error: 'Taksit güncellenemedi' }, { status: 500 })
  }
}

/** Taksit sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; installmentId: string }> }
) {
  try {
    const { id, installmentId } = await params
    const existing = await prisma.inheritanceTaxInstallment.findFirst({
      where: { id: installmentId, inheritanceId: id },
    })
    if (!existing) return NextResponse.json({ error: 'Taksit bulunamadı' }, { status: 404 })
    await prisma.inheritanceTaxInstallment.delete({ where: { id: installmentId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Miras tax installment delete error:', error)
    return NextResponse.json({ error: 'Taksit silinemedi' }, { status: 500 })
  }
}
