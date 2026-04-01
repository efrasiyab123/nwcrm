import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as {
      status?: string
      requestedAmount?: number | null
      sentAt?: string | null
      completedAt?: string | null
      note?: string | null
    }

    const updated = await prisma.supplierDispatch.update({
      where: { id },
      data: {
        ...(body.status ? { status: String(body.status) } : {}),
        ...(body.requestedAmount !== undefined ? { requestedAmount: body.requestedAmount == null ? null : Number(body.requestedAmount) } : {}),
        ...(body.sentAt !== undefined ? { sentAt: body.sentAt ? new Date(body.sentAt) : null } : {}),
        ...(body.completedAt !== undefined ? { completedAt: body.completedAt ? new Date(body.completedAt) : null } : {}),
        ...(body.note !== undefined ? { note: body.note ? String(body.note) : null } : {}),
      },
      include: {
        supplierCari: { select: { id: true, name: true, phone: true, email: true, specialties: true, score: true, isActiveWorker: true } },
        property: { select: { id: true, title: true, city: true, district: true } },
        media: true,
      },
    })

    await logPersonnelAction(req, {
      action: 'SUPPLIER_DISPATCH_UPDATED',
      entityType: 'SUPPLIER_DISPATCH',
      entityId: updated.id,
      entityLabel: updated.complaintTitle,
      payload: {
        status: updated.status,
        requestedAmount: updated.requestedAmount,
        sentAt: updated.sentAt,
        completedAt: updated.completedAt,
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Supplier dispatch PATCH error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}
