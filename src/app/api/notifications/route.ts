import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { listIncomingMessages } from '@/lib/chat-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ items: [] })

    const incoming = (await listIncomingMessages(userId)).slice(0, 5)
    const senderIds = Array.from(new Set(incoming.map((m) => m.fromUserId)))
    const senders = await prisma.user.findMany({
      where: { id: { in: senderIds } },
      select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
    })
    const senderMap = new Map(senders.map((s) => [s.id, s]))

    const messageItems = incoming.map((m) => {
      const s = senderMap.get(m.fromUserId)
      const fromName = s ? [s.firstName, s.lastName].filter(Boolean).join(' ') || s.email : 'Kullanici'
      const icon = s?.avatar ? (s.avatar.startsWith('/') ? s.avatar : `/uploads/${s.avatar}`) : null
      return {
        type: 'message',
        from: fromName,
        content: m.text.length > 80 ? `${m.text.slice(0, 80)}...` : m.text,
        icon,
        createdAt: m.sentOn,
      }
    })

    const pendingUsers = await prisma.user.count({ where: { isActive: false } })
    const reminderItems = [
      {
        type: 'task',
        from: 'Takvim & Gorevler',
        content: 'Bugunku ajanda ve gorevleri kontrol etmeyi unutma.',
        icon: null,
        createdAt: new Date().toISOString(),
      },
      ...(pendingUsers > 0
        ? [
            {
              type: 'approval',
              from: 'Uyelik Onayi',
              content: `${pendingUsers} kullanici onay bekliyor.`,
              icon: null,
              createdAt: new Date().toISOString(),
            },
          ]
        : []),
    ]

    const items = [...messageItems, ...reminderItems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12)

    return NextResponse.json({ items })
  } catch (error) {
    console.error('Notifications GET error:', error)
    return NextResponse.json({ items: [] })
  }
}
