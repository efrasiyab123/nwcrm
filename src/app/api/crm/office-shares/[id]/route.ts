import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { HQ_OFFICE_ID } from '@/lib/office-scope'

// The owning office (its manager or the customer's advisor) approves, rejects or revokes a share.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const { id } = await params
  const body = (await req.json().catch(() => null)) as { decision?: unknown } | null
  const decision = body?.decision
  if (decision !== 'APPROVED' && decision !== 'REJECTED') return NextResponse.json({ error: 'Onayla veya reddet seçin' }, { status: 400 })
  const share = await prisma.customerOfficeShare.findUnique({ where: { id }, select: { id: true, status: true, customerId: true, officeId: true, customer: { select: { officeId: true, advisorId: true, adSoyad: true } } } })
  if (!share) return NextResponse.json({ error: 'İstek bulunamadı' }, { status: 404 })
  const owner = (share.customer.officeId ?? HQ_OFFICE_ID) === member.officeId
  if (!owner || !(isAdmin(member.role) || share.customer.advisorId === member.id))
    return NextResponse.json({ error: 'Bu isteği yalnızca müşterinin ofis yöneticisi veya danışmanı yanıtlayabilir' }, { status: 403 })
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.customerOfficeShare.update({ where: { id }, data: { status: decision, decidedById: member.id, decidedAt: new Date() }, select: { id: true, status: true } })
    await tx.personnelActionLog.create({
      data: { userId: member.id, action: decision === 'APPROVED' ? 'CUSTOMER_SHARE_APPROVED' : 'CUSTOMER_SHARE_REJECTED', entityType: 'CUSTOMER', entityId: share.customerId, entityLabel: share.customer.adSoyad, payload: { shareId: id, officeId: share.officeId } },
    })
    return row
  })
  return NextResponse.json({ share: updated })
}
