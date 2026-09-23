import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function getSessionUser(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  const role = typeof token?.role === 'string' ? token.role : 'User'
  return { id, role }
}

export async function GET(req: NextRequest) {
  const me = await getSessionUser(req)
  const role = String(me.role || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  if (!me.id || !isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const items = await prisma.broadcastNotification.findMany({
    include: { createdByUser: { select: { id: true, email: true, firstName: true, lastName: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return NextResponse.json({ items })
}

export async function POST(req: NextRequest) {
  const me = await getSessionUser(req)
  const role = String(me.role || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  if (!me.id || !isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const body = (await req.json().catch(() => ({}))) as {
    title?: string
    message?: string
    channel?: string
    targetType?: 'ALL' | 'GROUPS' | 'USERS'
    targetRoles?: string[]
    targetUserIds?: string[]
  }

  const title = String(body.title || '').trim()
  const message = String(body.message || '').trim()
  if (!title || !message) return NextResponse.json({ error: 'Başlık ve mesaj zorunlu' }, { status: 400 })

  const targetType = body.targetType || 'ALL'
  const targetRoles = Array.isArray(body.targetRoles) ? body.targetRoles.filter(Boolean) : []
  const targetUserIds = Array.isArray(body.targetUserIds) ? body.targetUserIds.filter(Boolean) : []

  if (targetType === 'GROUPS' && targetRoles.length === 0) {
    return NextResponse.json({ error: 'Grup seçimi zorunlu' }, { status: 400 })
  }
  if (targetType === 'USERS' && targetUserIds.length === 0) {
    return NextResponse.json({ error: 'Kişi seçimi zorunlu' }, { status: 400 })
  }

  const created = await prisma.broadcastNotification.create({
    data: {
      title,
      message,
      channel: body.channel || 'office',
      targetType,
      targetRoles: targetRoles.length ? targetRoles : Prisma.DbNull,
      targetUserIds: targetUserIds.length ? targetUserIds : Prisma.DbNull,
      createdByUserId: me.id,
    },
  })

  return NextResponse.json(created, { status: 201 })
}
