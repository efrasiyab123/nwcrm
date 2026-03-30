import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { appendGroupMessage, listGroupMessages } from '@/lib/chat-group-messages-store'
import { listGroupsForUser } from '@/lib/chat-groups-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params

    const groups = await listGroupsForUser(userId)
    const membership = groups.find((g) => g.id === id)
    if (!membership?.joined) return NextResponse.json({ error: 'Bu gruba erisiminiz yok' }, { status: 403 })

    const items = await listGroupMessages(id)
    const userIds = Array.from(new Set(items.map((i) => i.fromUserId)))
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, email: true, firstName: true, lastName: true, avatar: true },
    })
    const userMap = new Map(users.map((u) => [u.id, u]))

    return NextResponse.json(
      items.map((m) => {
        const u = userMap.get(m.fromUserId)
        return {
          id: m.id,
          text: m.text,
          sentOn: m.sentOn,
          from: {
            id: m.fromUserId,
            name: u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : 'Kullanici',
            avatar: u?.avatar || '',
          },
        }
      }),
    )
  } catch (error) {
    console.error('Group messages GET error:', error)
    return NextResponse.json({ error: 'Mesajlar alinamadi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { text?: string }
    const text = String(body.text || '').trim()
    if (!text) return NextResponse.json({ error: 'Mesaj bos olamaz' }, { status: 400 })

    const groups = await listGroupsForUser(userId)
    const membership = groups.find((g) => g.id === id)
    if (!membership?.joined) return NextResponse.json({ error: 'Bu gruba erisiminiz yok' }, { status: 403 })

    const message = await appendGroupMessage({ groupId: id, fromUserId: userId, text })
    return NextResponse.json(message)
  } catch (error) {
    console.error('Group messages POST error:', error)
    return NextResponse.json({ error: 'Mesaj gonderilemedi' }, { status: 500 })
  }
}
