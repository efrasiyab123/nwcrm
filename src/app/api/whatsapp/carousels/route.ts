import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { normalizeCards, type CardInputPayload } from '@/lib/whatsapp'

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
  const messageStyle = String(searchParams.get('messageStyle') || '').trim()
  const scenario = String(searchParams.get('scenario') || '').trim()
  const activeOnly = searchParams.get('activeOnly') === '1'

  const items = await prisma.whatsappCarousel.findMany({
    where: {
      ...(messageStyle ? { messageStyle } : {}),
      ...(scenario ? { scenario } : {}),
      ...(activeOnly ? { isActive: true } : {}),
    },
    include: { cards: { orderBy: { sortOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json({ items })
}

export async function POST(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const body = (await req.json().catch(() => ({}))) as {
    name?: string
    templateName?: string
    languageCode?: string
    templateKind?: string
    messageStyle?: string
    scenario?: string
    bodyParams?: string[]
    isActive?: boolean
    cards?: CardInputPayload[]
  }

  const name = String(body.name || '').trim()
  const templateName = String(body.templateName || '').trim()
  const templateKind = String(body.templateKind || 'simple').trim() === 'carousel' ? 'carousel' : 'simple'
  if (!name || !templateName) {
    return NextResponse.json({ error: 'Ad ve template adı zorunlu' }, { status: 400 })
  }

  const cards = normalizeCards(body.cards || [])
  if (templateKind === 'carousel' && (cards.length < 2 || cards.length > 10)) {
    return NextResponse.json({ error: 'Carousel 2 ile 10 arasında kart içermeli' }, { status: 400 })
  }

  const created = await prisma.whatsappCarousel.create({
    data: {
      name,
      templateName,
      languageCode: String(body.languageCode || 'tr').trim() || 'tr',
      templateKind,
      messageStyle: body.messageStyle ? String(body.messageStyle).trim() : null,
      scenario: body.scenario ? String(body.scenario).trim() : null,
      bodyParams: Array.isArray(body.bodyParams) ? body.bodyParams.map((x) => String(x)) : undefined,
      isActive: body.isActive !== false,
      createdByUserId: me.id,
      ...(cards.length ? { cards: { create: cards } } : {}),
    },
    include: { cards: { orderBy: { sortOrder: 'asc' } } },
  })

  return NextResponse.json(created, { status: 201 })
}
