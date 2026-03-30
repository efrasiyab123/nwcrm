import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { appendChatMessage, listConversation } from '@/lib/chat-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest) {
  try {
    const currentUserId = await getCurrentUserId(req)
    if (!currentUserId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const peerId = req.nextUrl.searchParams.get('peerId')
    if (!peerId) return NextResponse.json({ error: 'peerId gerekli' }, { status: 400 })

    const items = await listConversation(currentUserId, peerId)
    return NextResponse.json(items)
  } catch (error) {
    console.error('Chat messages GET error:', error)
    return NextResponse.json({ error: 'Mesajlar alinamadi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const currentUserId = await getCurrentUserId(req)
    if (!currentUserId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const body = (await req.json().catch(() => ({}))) as { toUserId?: string; text?: string }
    const toUserId = String(body.toUserId || '').trim()
    const text = String(body.text || '').trim()
    if (!toUserId || !text) {
      return NextResponse.json({ error: 'Eksik alan' }, { status: 400 })
    }

    const saved = await appendChatMessage({
      fromUserId: currentUserId,
      toUserId,
      text,
    })
    return NextResponse.json(saved)
  } catch (error) {
    console.error('Chat messages POST error:', error)
    return NextResponse.json({ error: 'Mesaj gonderilemedi' }, { status: 500 })
  }
}
