import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { addMemberToGroup, getGroupById, listGroupsForUser } from '@/lib/chat-groups-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const currentUserId = await getCurrentUserId(req)
    if (!currentUserId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params

    const body = (await req.json().catch(() => ({}))) as { userId?: string }
    const targetUserId = String(body.userId || '').trim()
    if (!targetUserId) return NextResponse.json({ error: 'Kullanici secimi gerekli' }, { status: 400 })

    const groups = await listGroupsForUser(currentUserId)
    const membership = groups.find((g) => g.id === id)
    if (!membership?.joined) return NextResponse.json({ error: 'Bu gruba erisiminiz yok' }, { status: 403 })
    if (!membership.isAdmin) return NextResponse.json({ error: 'Sadece grup yoneticisi kisi ekleyebilir' }, { status: 403 })

    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId }, select: { id: true, isActive: true } })
    if (!targetUser || !targetUser.isActive) {
      return NextResponse.json({ error: 'Aktif kullanici bulunamadi' }, { status: 404 })
    }

    const group = await getGroupById(id)
    if (!group) return NextResponse.json({ error: 'Grup bulunamadi' }, { status: 404 })
    if (group.members.includes(targetUser.id)) {
      return NextResponse.json({ error: 'Kullanici zaten grupta' }, { status: 400 })
    }

    await addMemberToGroup(id, targetUser.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Group add member POST error:', error)
    return NextResponse.json({ error: 'Kisi eklenemedi' }, { status: 500 })
  }
}
