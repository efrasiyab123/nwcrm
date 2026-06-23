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

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const { id } = await params
  const item = await prisma.whatsappCarousel.findUnique({
    where: { id },
    include: { cards: { orderBy: { sortOrder: 'asc' } } },
  })
  if (!item) return NextResponse.json({ error: 'Bulunamadı' }, { status: 404 })
  return NextResponse.json(item)
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const { id } = await params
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

  const existing = await prisma.whatsappCarousel.findUnique({ where: { id } })
  if (!existing) return NextResponse.json({ error: 'Bulunamadı' }, { status: 404 })

  const name = String(body.name || '').trim()
  const templateName = String(body.templateName || '').trim()
  if (!name || !templateName) {
    return NextResponse.json({ error: 'Ad ve template adı zorunlu' }, { status: 400 })
  }

  const templateKind = String(body.templateKind || existing.templateKind || 'simple').trim() === 'carousel' ? 'carousel' : 'simple'
  const cards = normalizeCards(body.cards || [])
  if (templateKind === 'carousel' && (cards.length < 2 || cards.length > 10)) {
    return NextResponse.json({ error: 'Carousel 2 ile 10 arasında kart içermeli' }, { status: 400 })
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.whatsappCarouselCard.deleteMany({ where: { carouselId: id } })
    return tx.whatsappCarousel.update({
      where: { id },
      data: {
        name,
        templateName,
        languageCode: String(body.languageCode || 'tr').trim() || 'tr',
        templateKind,
        messageStyle: body.messageStyle ? String(body.messageStyle).trim() : null,
        scenario: body.scenario ? String(body.scenario).trim() : null,
        bodyParams: Array.isArray(body.bodyParams) ? body.bodyParams.map((x) => String(x)) : undefined,
        isActive: body.isActive !== false,
        ...(cards.length ? { cards: { create: cards } } : {}),
      },
      include: { cards: { orderBy: { sortOrder: 'asc' } } },
    })
  })

  return NextResponse.json(updated)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const { id } = await params
  await prisma.whatsappCarousel.delete({ where: { id } }).catch(() => undefined)
  return NextResponse.json({ ok: true })
}
