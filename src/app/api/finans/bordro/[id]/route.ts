import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tek bordro özeti detayı (kesintiler + prim kalemleri). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    if (!id) return NextResponse.json({ error: 'id gerekli' }, { status: 400 })

    const payroll = await prisma.payrollSummary.findUnique({
      where: { id },
      include: {
        period: { select: { id: true, year: true, month: true, status: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        deductions: true,
        primPayments: { select: { id: true, receiptNo: true, transactionDate: true, netAmount: true } },
        commissionItems: {
          include: {
            rule: { select: { name: true } },
            closingRecord: {
              select: { id: true, closingDate: true, saleAmount: true, commissionAmount: true },
            },
          },
        },
      },
    })

    if (!payroll) return NextResponse.json({ error: 'Bordro bulunamadı' }, { status: 404 })

    const serialized = {
      ...payroll,
      totalBrut: Number(payroll.totalBrut),
      totalDeductions: Number(payroll.totalDeductions),
      payableNet: Number(payroll.payableNet),
      paidAmount: Number(payroll.paidAmount),
      deductions: payroll.deductions.map((d) => ({
        ...d,
        amount: Number(d.amount),
      })),
      primPayments: (payroll.primPayments ?? []).map((t) => ({
        id: t.id,
        receiptNo: t.receiptNo,
        transactionDate: t.transactionDate,
        netAmount: Number(t.netAmount),
      })),
      commissionItems: payroll.commissionItems.map((c) => ({
        ...c,
        amount: Number(c.amount),
        ruleName: c.rule?.name ?? null,
        closingRecord: c.closingRecord
          ? {
              id: c.closingRecord.id,
              closingDate: c.closingRecord.closingDate,
              saleAmount: Number(c.closingRecord.saleAmount),
              commissionAmount: Number(c.closingRecord.commissionAmount),
            }
          : null,
      })),
    }

    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Payroll detail GET error:', error)
    return NextResponse.json({ error: 'Bordro detayı alınamadı' }, { status: 500 })
  }
}
