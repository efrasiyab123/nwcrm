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
    const body = (await req.json().catch(() => ({}))) as { status?: string; note?: string }
    const status = String(body.status || '').trim()
    const note = String(body.note || '').trim()
    if (!status) return NextResponse.json({ error: 'Status gerekli' }, { status: 400 })

    const smartMatch = getSmartMatchDelegate()
    const actionLog = getSmartMatchActionLogDelegate()
    const updated = await smartMatch.update({
      where: { id },
      data: { status },
    })

    await actionLog.create({
      data: {
        smartMatchId: id,
        action: 'STATUS_CHANGE',
        actorUserId: actorId,
        note: note || null,
        payload: { status },
      },
    })

    return NextResponse.json({ success: true, item: updated })
  } catch (error) {
    console.error('SmartMatch update error:', error)
    if (error instanceof Error && error.message === 'SMART_MATCH_NOT_READY') {
      return NextResponse.json({ error: 'Akilli eslesme modulu henuz hazir degil' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Eslesme guncellenemedi' }, { status: 500 })
  }
}
