import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { listLatestContactMessages } from '@/lib/chat-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest) {
  try {
    const currentUserId = await getCurrentUserId(req)
    if (!currentUserId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const users = await prisma.user.findMany({
      where: { isActive: true, NOT: { id: currentUserId } },
      select: { id: true, email: true, firstName: true, lastName: true, avatar: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { email: 'asc' }],
    })

    const latestMap = await listLatestContactMessages(currentUserId)

    const contacts = users.map((u) => {
      const latest = latestMap.get(u.id)
      return {
        id: u.id,
        email: u.email,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email,
        avatar: u.avatar || null,
        message: latest?.text || '',
        time: latest?.sentOn || new Date().toISOString(),
      }
    })

    return NextResponse.json(contacts)
  } catch (error) {
    console.error('Chat contacts GET error:', error)
    return NextResponse.json({ error: 'Kisiler alinamadi' }, { status: 500 })
  }
}
