import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { joinGroup, leaveGroup } from '@/lib/chat-groups-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { action?: 'join' | 'leave' }
    if (!body.action) return NextResponse.json({ error: 'action gerekli' }, { status: 400 })

    const updated = body.action === 'join' ? await joinGroup(id, userId) : await leaveGroup(id, userId)
    if (!updated) return NextResponse.json({ error: 'Grup bulunamadi' }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Group membership PATCH error:', error)
    return NextResponse.json({ error: 'Islem basarisiz' }, { status: 500 })
  }
}
