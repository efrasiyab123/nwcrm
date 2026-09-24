import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { listCustomerFollowUps } from '@/lib/crm-customer-followups'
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
    const me = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true, firstName: true, lastName: true, email: true } })
    if (!me) return NextResponse.json({ items: [] })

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

    const broadcastWhere = {
      OR: [
        { targetType: 'ALL' as const },
        { targetType: 'GROUPS' as const, targetRoles: { array_contains: [me.role] } },
        { targetType: 'USERS' as const, targetUserIds: { array_contains: [me.id] } },
      ],
    }

    const [broadcasts, receipts] = await Promise.all([
      prisma.broadcastNotification.findMany({
        where: broadcastWhere,
        include: { createdByUser: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      prisma.notificationReadReceipt.findMany({
        where: { userId },
        select: { notificationId: true },
      }),
    ])
    const readSet = new Set(receipts.map((r) => r.notificationId))
    const broadcastItems = broadcasts.map((b) => {
      const from = b.createdByUser
        ? [b.createdByUser.firstName, b.createdByUser.lastName].filter(Boolean).join(' ') || b.createdByUser.email
        : 'Yonetim'
      return {
        id: b.id,
        type: 'broadcast',
        from,
        title: b.title,
        content: b.message.length > 90 ? `${b.message.slice(0, 90)}...` : b.message,
        fullMessage: b.message,
        icon: null,
        createdAt: b.createdAt.toISOString(),
        isRead: readSet.has(b.id),
      }
    })

    const actor = await currentAccess(req)
    const followups = actor && permits(actor, 'crm.musteri.goruntule') ? await listCustomerFollowUps(actor) : []
    const dueCount = followups.filter((item) => item.status === 'due').length
    const followupItems = dueCount
      ? [
          {
            type: 'customer-followup',
            from: 'Müşteri takibi',
            content: `${dueCount} müşteride son durum bekleniyor. Sonuç yazın veya takibi kapatın.`,
            href: '/panel/crm/satis-merkezi',
            icon: null,
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ]
      : []
    const items = [...followupItems, ...broadcastItems, ...messageItems, ...reminderItems]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 12)

    return NextResponse.json({ items })
  } catch (error) {
    console.error('Notifications GET error:', error)
    return NextResponse.json({ items: [] })
  }
}
