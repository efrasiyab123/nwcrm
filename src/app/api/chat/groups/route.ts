import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { createGroup, listGroupsForUser } from '@/lib/chat-groups-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const groups = await listGroupsForUser(userId)
    return NextResponse.json(groups)
  } catch (error) {
    console.error('Chat groups GET error:', error)
    return NextResponse.json({ error: 'Gruplar alinamadi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const body = (await req.json().catch(() => ({}))) as { name?: string; description?: string }
    const name = String(body.name || '').trim()
    if (!name) return NextResponse.json({ error: 'Grup adi gerekli' }, { status: 400 })

    const group = await createGroup({ name, description: body.description, userId })
    return NextResponse.json(group)
  } catch (error) {
    console.error('Chat groups POST error:', error)
    return NextResponse.json({ error: 'Grup olusturulamadi' }, { status: 500 })
  }
}
