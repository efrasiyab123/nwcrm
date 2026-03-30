import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dönem bazlı bordro özetleri (prim + kesinti + net + ödenen). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const periodId = searchParams.get('periodId')
    const userId = searchParams.get('userId')
    const status = searchParams.get('status')

    if (!periodId) return NextResponse.json({ error: 'periodId gerekli' }, { status: 400 })

    const where: { periodId: string; userId?: string; status?: string } = { periodId }
    if (userId) where.userId = userId
    if (status) where.status = status

    const list = await prisma.payrollSummary.findMany({
      where,
      orderBy: { user: { lastName: 'asc' } },
      include: {
        period: { select: { id: true, year: true, month: true, status: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        deductions: true,
        commissionItems: { include: { rule: { select: { name: true } }, closingRecord: { select: { id: true, closingDate: true, saleAmount: true, commissionAmount: true } } } },
        _count: { select: { primPayments: true } },
      },
    })

    const serialized = list.map((p) => ({
      ...p,
      totalBrut: Number(p.totalBrut),
      totalDeductions: Number(p.totalDeductions),
      payableNet: Number(p.payableNet),
      paidAmount: Number(p.paidAmount),
      deductions: p.deductions.map((d) => ({ ...d, amount: Number(d.amount) })),
      commissionItems: p.commissionItems.map((c) => ({
        ...c,
        matrahAmount: Number(c.matrahAmount),
        rateOrFixed: c.rateOrFixed != null ? Number(c.rateOrFixed) : null,
        amount: Number(c.amount),
      })),
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Payroll GET error:', error)
    return NextResponse.json({ error: 'Bordro listesi alınamadı' }, { status: 500 })
  }
}
