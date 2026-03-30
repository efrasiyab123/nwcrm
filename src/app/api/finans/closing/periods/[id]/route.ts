import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dönem durumu güncelle (OPEN, PENDING_APPROVAL, CLOSED, REOPENED). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const { status } = body as { status?: string }
    const valid = ['OPEN', 'PENDING_APPROVAL', 'CLOSED', 'REOPENED']
    if (!status || !valid.includes(status))
      return NextResponse.json({ error: 'Geçerli status: OPEN, PENDING_APPROVAL, CLOSED, REOPENED' }, { status: 400 })

    const period = await prisma.closingPeriod.update({
      where: { id },
      data: { status },
    })
    return NextResponse.json(period)
  } catch (error) {
    console.error('Period PATCH error:', error)
    return NextResponse.json({ error: 'Dönem güncellenemedi' }, { status: 500 })
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const period = await prisma.closingPeriod.findUnique({
      where: { id },
      include: {
        _count: {
          select: { closingRecords: true, payrollSummaries: true, commissionItems: true },
        },
      },
    })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })
    return NextResponse.json(period)
  } catch (error) {
    console.error('Period GET error:', error)
    return NextResponse.json({ error: 'Dönem alınamadı' }, { status: 500 })
  }
}
