import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Onaya gönder / Onayla / Reddet */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { userId, periodId, action } = body as { userId?: string; periodId?: string; action?: string }
    if (!userId || !periodId || !action) return NextResponse.json({ error: 'userId, periodId, action zorunlu' }, { status: 400 })

    const period = await prisma.closingPeriod.findUnique({ where: { id: periodId } })
    if (!period) return NextResponse.json({ error: 'Dönem bulunamadı' }, { status: 404 })

    if (action === 'submit') {
      await prisma.hakedisApproval.upsert({
        where: { userId_periodId: { userId, periodId } },
        create: { userId, periodId, status: 'PENDING_APPROVAL' },
        update: { status: 'PENDING_APPROVAL' },
      })
      return NextResponse.json({ ok: true, status: 'PENDING_APPROVAL' })
    }
    if (action === 'approve') {
      await prisma.hakedisApproval.upsert({
        where: { userId_periodId: { userId, periodId } },
        create: { userId, periodId, status: 'APPROVED', approvedAt: new Date(), approvedBy: null },
        update: { status: 'APPROVED', approvedAt: new Date(), approvedBy: null },
      })
      return NextResponse.json({ ok: true, status: 'APPROVED' })
    }
    if (action === 'reject') {
      await prisma.hakedisApproval.upsert({
        where: { userId_periodId: { userId, periodId } },
        create: { userId, periodId, status: 'DRAFT' },
        update: { status: 'DRAFT', approvedAt: null, approvedBy: null },
      })
      return NextResponse.json({ ok: true, status: 'DRAFT' })
    }
    return NextResponse.json({ error: 'Geçersiz action' }, { status: 400 })
  } catch (error) {
    console.error('Hakedis approve error:', error)
    return NextResponse.json({ error: 'İşlem yapılamadı' }, { status: 500 })
  }
}
