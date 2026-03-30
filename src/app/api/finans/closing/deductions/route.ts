import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Bordro kesintisi ekle; payroll totalDeductions ve payableNet güncelle. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { payrollSummaryId, type, amount, description } = body as {
      payrollSummaryId?: string
      type?: string
      amount?: number
      description?: string
    }

    if (!payrollSummaryId || !type || amount == null || amount < 0)
      return NextResponse.json({ error: 'payrollSummaryId, type ve amount (>=0) gerekli' }, { status: 400 })
    const validTypes = ['AVANS', 'STOPAJ', 'ICRA', 'OTHER']
    if (!validTypes.includes(type))
      return NextResponse.json({ error: 'type: AVANS, STOPAJ, ICRA veya OTHER olmalı' }, { status: 400 })

    const summary = await prisma.payrollSummary.findUnique({ where: { id: payrollSummaryId } })
    if (!summary) return NextResponse.json({ error: 'Bordro bulunamadı' }, { status: 404 })

    await prisma.payrollDeduction.create({
      data: {
        payrollSummaryId,
        type,
        amount,
        description: description?.trim() || null,
      },
    })

    const deductions = await prisma.payrollDeduction.findMany({
      where: { payrollSummaryId },
      select: { amount: true },
    })
    const totalDeductions = deductions.reduce((s, d) => s + Number(d.amount), 0)
    const payableNet = Math.max(0, Number(summary.totalBrut) - totalDeductions)

    await prisma.payrollSummary.update({
      where: { id: payrollSummaryId },
      data: {
        totalDeductions,
        payableNet,
      },
    })

    return NextResponse.json({
      totalDeductions,
      payableNet,
    }, { status: 201 })
  } catch (error) {
    console.error('Deductions POST error:', error)
    return NextResponse.json({ error: 'Kesinti eklenemedi' }, { status: 500 })
  }
}
