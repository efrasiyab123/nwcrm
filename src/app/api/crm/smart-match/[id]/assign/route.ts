import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getSmartMatchActionLogDelegate, getSmartMatchDelegate } from '@/lib/smart-match/delegate'

async function getActorId(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' ? id : null
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actorId = await getActorId(req)
    if (!actorId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { note?: string }
    const note = String(body.note || '').trim()

    const smartMatch = getSmartMatchDelegate()
    const actionLog = getSmartMatchActionLogDelegate()
    const updated = await smartMatch.update({
      where: { id },
      data: {
        status: 'ASSIGNED',
        assignedBy: actorId,
        assignedAt: new Date(),
      },
      include: { customer: { select: { id: true } }, property: { select: { id: true } } },
    })

    await actionLog.create({
      data: {
        smartMatchId: id,
        action: 'ASSIGN',
        actorUserId: actorId,
        note: note || null,
      },
    })

    return NextResponse.json({ success: true, item: updated })
  } catch (error) {
    console.error('SmartMatch assign error:', error)
    if (error instanceof Error && error.message === 'SMART_MATCH_NOT_READY') {
      return NextResponse.json({ error: 'Akilli eslesme modulu henuz hazir degil' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Eslesme atanamadi' }, { status: 500 })
  }
}
