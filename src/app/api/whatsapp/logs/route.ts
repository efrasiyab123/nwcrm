import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function requireAdmin(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  const role = String((typeof token?.role === 'string' ? token.role : 'User') || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  return { id, isAdmin }
}

export async function GET(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const { searchParams } = new URL(req.url)
  const status = String(searchParams.get('status') || '').trim()
  const mode = String(searchParams.get('mode') || '').trim()
  const templateName = String(searchParams.get('templateName') || '').trim()
  const q = String(searchParams.get('q') || '').trim()
  const campaignId = String(searchParams.get('campaignId') || '').trim()
  const from = String(searchParams.get('from') || '').trim()
  const to = String(searchParams.get('to') || '').trim()
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 50)))
  const skip = (page - 1) * limit

  const where = {
    ...(status ? { status } : {}),
    ...(mode ? { mode } : {}),
    ...(templateName ? { templateName: { contains: templateName, mode: 'insensitive' as const } } : {}),
    ...(q ? { toPhone: { contains: q, mode: 'insensitive' as const } } : {}),
    ...(campaignId ? { campaignId } : {}),
    ...(from || to
      ? {
          createdAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {}),
          },
        }
      : {}),
  }

  const [items, total] = await Promise.all([
    prisma.whatsappMessageLog.findMany({
      where,
      include: {
        carousel: { select: { id: true, name: true } },
        customer: { select: { id: true, adSoyad: true } },
        campaign: { select: { id: true, name: true } },
        createdByUser: { select: { id: true, email: true, firstName: true, lastName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip,
    }),
    prisma.whatsappMessageLog.count({ where }),
  ])

  return NextResponse.json({
    filters: {
      status,
      mode,
      templateName,
      q,
      campaignId,
      from,
      to,
    },
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  })
}
