import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function createToken() {
  return `inv_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`
}

export async function POST(_: Request, ctx: { params: Promise<{ customerId: string }> }) {
  try {
    const { customerId } = await ctx.params
    const membership = await prisma.customerPortalMembership.findUnique({
      where: { customerId },
      select: { id: true, status: true, panelEnabled: true },
    })

    if (!membership) return NextResponse.json({ error: 'Önce üyelik oluşturulmalı' }, { status: 400 })
    if (membership.status !== 'APPROVED' || !membership.panelEnabled) {
      return NextResponse.json({ error: 'Davet için üyelik onaylı ve panel açık olmalı' }, { status: 400 })
    }

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7)

    const invite = await prisma.customerPortalInvite.create({
      data: {
        customerId,
        membershipId: membership.id,
        token: createToken(),
        expiresAt,
        createdBy: 'admin',
      },
    })

    await prisma.customerPortalAuditLog.create({
      data: {
        customerId,
        action: 'INVITE_CREATED',
        actor: 'admin',
        payload: { inviteId: invite.id, expiresAt },
      },
    })

    return NextResponse.json({
      ...invite,
      inviteUrl: `/portal/invite/${invite.token}`,
    })
  } catch (error) {
    console.error('Portal invite POST error:', error)
    return NextResponse.json({ error: 'Davet linki üretilemedi' }, { status: 500 })
  }
}
