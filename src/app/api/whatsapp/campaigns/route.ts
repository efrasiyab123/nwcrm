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

  const items = await prisma.whatsappCampaign.findMany({
    include: {
      carousel: { select: { id: true, name: true } },
      createdByUser: { select: { id: true, firstName: true, lastName: true, email: true } },
      _count: { select: { logs: true, audience: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return NextResponse.json({ items })
}
