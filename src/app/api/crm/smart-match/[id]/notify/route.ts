import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { createTask } from '@/lib/task-store'
import { getSmartMatchActionLogDelegate, getSmartMatchDelegate } from '@/lib/smart-match/delegate'

async function getActorId(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' ? id : null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actorId = await getActorId(req)
    if (!actorId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { note?: string; reminderAt?: string; assigneeUserId?: string }
    const note = String(body.note || '').trim()
    const reminderAt = body.reminderAt ? new Date(body.reminderAt) : null

    const smartMatch = getSmartMatchDelegate()
    const actionLog = getSmartMatchActionLogDelegate()
    const match = await smartMatch.update({
      where: { id },
      data: {
        status: 'NOTIFIED',
        notifiedAt: new Date(),
        reminderAt,
      },
      include: {
        customer: { select: { adSoyad: true } },
        property: { select: { title: true } },
      },
    })

    await actionLog.create({
      data: {
        smartMatchId: id,
        action: 'NOTIFY',
        actorUserId: actorId,
        note: note || null,
        payload: reminderAt ? { reminderAt: reminderAt.toISOString() } : undefined,
      },
    })

    await createTask({
      boardId: 'default-board',
      title: `Akilli eslesme bildirimi: ${match.customer.adSoyad}`,
      description: `${match.customer.adSoyad} icin ${match.property.title} ilan eslesmesi bilgilendirildi.${note ? ` Not: ${note}` : ''}`,
      taskType: 'SMART_MATCH_NOTIFY',
      assigneeUserId: body.assigneeUserId,
      dueDate: reminderAt ? reminderAt.toISOString() : undefined,
      createdByUserId: actorId,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('SmartMatch notify error:', error)
    if (error instanceof Error && error.message === 'SMART_MATCH_NOT_READY') {
      return NextResponse.json({ error: 'Akilli eslesme modulu henuz hazir degil' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Bildirim islemi basarisiz' }, { status: 500 })
  }
}
