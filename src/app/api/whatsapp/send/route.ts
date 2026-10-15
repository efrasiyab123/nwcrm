import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { customerOfficeWhere, withCustomerOffice } from '@/lib/office-scope'
import {
  buildScenarioPayload,
  delayMs,
  getPublicBaseUrl,
  getWhatsappConfig,
  normalizePhone,
  resolvePublicImageUrl,
  sendSimpleTemplate,
  sendCarouselTemplate,
  type CarouselButton,
} from '@/lib/whatsapp'

async function requireAdmin(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  const role = String((typeof token?.role === 'string' ? token.role : 'User') || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  return { id, isAdmin }
}

export async function POST(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const body = (await req.json().catch(() => ({}))) as {
    mode?: 'single' | 'selected' | 'all' | 'bulk'
    carouselId?: string
    savedTemplateId?: string
    toPhone?: string
    templateName?: string
    languageCode?: string
    bodyParams?: string[]
    scenario?: string
    scenarioParams?: string[]
    selectedCustomers?: Array<{ id?: string; phone?: string }>
    filters?: { tip?: string; durum?: string; sehir?: string; ilce?: string; mahalle?: string; kaynak?: string; q?: string }
    batchSize?: number
    delayMs?: number
    campaignName?: string
  }
  const mode = body.mode || 'single'
  const savedTemplateId = String(body.savedTemplateId || '').trim()
  let carouselSendId = String(body.carouselId || '').trim()
  const toPhone = normalizePhone(body.toPhone || '')
  const batchSize = Math.min(100, Math.max(1, Number(body.batchSize || 20)))
  const intervalMs = Math.min(10000, Math.max(0, Number(body.delayMs || 0)))

  let campaignId: string | null = null
  let logTemplateId: string | null = savedTemplateId || carouselSendId || null

  let scenarioPayload = body.scenario ? buildScenarioPayload(body.scenario, body.scenarioParams) : null
  let templateName = String(body.templateName || scenarioPayload?.templateName || '').trim()
  let languageCode = String(body.languageCode || 'tr').trim() || 'tr'
  let bodyParams = Array.isArray(body.bodyParams)
    ? body.bodyParams.map((x) => String(x))
    : scenarioPayload?.bodyParams || []

  if (savedTemplateId) {
    const saved = await prisma.whatsappCarousel.findUnique({
      where: { id: savedTemplateId },
      include: { cards: { orderBy: { sortOrder: 'asc' } } },
    })
    if (!saved) return NextResponse.json({ error: 'Kayıtlı şablon bulunamadı' }, { status: 404 })
    if (!saved.isActive) return NextResponse.json({ error: 'Seçilen şablon pasif' }, { status: 400 })
    templateName = saved.templateName
    languageCode = saved.languageCode || languageCode
    bodyParams = Array.isArray(saved.bodyParams) ? (saved.bodyParams as string[]) : bodyParams
    scenarioPayload = null
    logTemplateId = saved.id
    if (saved.templateKind === 'carousel' && saved.cards.length >= 2) {
      carouselSendId = saved.id
    } else {
      carouselSendId = ''
    }
  }

  if (!carouselSendId && !templateName) {
    return NextResponse.json({ error: 'Kayıtlı şablon veya mesaj senaryosu seçin' }, { status: 400 })
  }

  if (mode !== 'single' && String(body.campaignName || '').trim()) {
    const campaign = await prisma.whatsappCampaign.create({
      data: {
        name: String(body.campaignName || '').trim(),
        scenario: body.scenario ? String(body.scenario) : null,
        templateName: templateName || 'carousel_campaign',
        languageCode,
        bodyParams: bodyParams.length ? bodyParams : undefined,
        carouselId: logTemplateId,
        recipientMode: mode,
        recipientFilter: body.filters ? (body.filters as object) : undefined,
        selectedCount: Array.isArray(body.selectedCustomers) ? body.selectedCustomers.length : 0,
        status: 'SENDING',
        createdByUserId: me.id,
      },
    })
    campaignId = campaign.id
  }

  const config = await getWhatsappConfig()
  const baseUrl = getPublicBaseUrl()
  let carousel:
    | (Awaited<ReturnType<typeof prisma.whatsappCarousel.findUnique>> & {
        cards: Array<{
          imageUrl: string
          bodyParams: unknown
          buttons: unknown
        }>
      })
    | null = null
  if (carouselSendId) {
    carousel = await prisma.whatsappCarousel.findUnique({
      where: { id: carouselSendId },
      include: { cards: { orderBy: { sortOrder: 'asc' } } },
    })
    if (!carousel) return NextResponse.json({ error: 'Carousel bulunamadı' }, { status: 404 })
    if (carousel.cards.length < 2) return NextResponse.json({ error: 'Carousel en az 2 kart içermeli' }, { status: 400 })

    const unreachable = carousel.cards
      .map((c) => resolvePublicImageUrl(c.imageUrl, baseUrl))
      .filter((u) => !/^https:\/\//i.test(u))

    if (unreachable.length) {
      return NextResponse.json(
        {
          error:
            'Görsel adresleri public HTTPS olmalı. Yüklenen görsellerin dışarıdan erişilebilmesi için PUBLIC_BASE_URL (https://...) ayarlayın veya kartlara doğrudan https görsel URL’si girin.',
        },
        { status: 400 }
      )
    }
  }

  const recipients: Array<{ customerId?: string; toPhone: string }> = []
  if (mode === 'single') {
    if (toPhone.length < 10) return NextResponse.json({ error: 'Geçerli bir WhatsApp numarası girin' }, { status: 400 })
    recipients.push({ toPhone })
  } else if (mode === 'selected' || mode === 'bulk') {
    const selected = Array.isArray(body.selectedCustomers) ? body.selectedCustomers : []
    selected.forEach((c) => {
      const normalized = normalizePhone(c.phone || '')
      if (normalized.length >= 10) recipients.push({ customerId: c.id, toPhone: normalized })
    })
  } else if (mode === 'all') {
    const filters = body.filters || {}
    const customers = await prisma.customer.findMany({
      where: {
        AND: [customerOfficeWhere(member)],
        whatsappOptOut: false,
        ...(filters.tip ? { tip: filters.tip } : {}),
        ...(filters.durum ? { durum: filters.durum } : {}),
        ...(filters.sehir ? { sehir: { contains: filters.sehir, mode: 'insensitive' } } : {}),
        ...(filters.ilce ? { ilce: { contains: filters.ilce, mode: 'insensitive' } } : {}),
        ...(filters.mahalle ? { mahalle: { contains: filters.mahalle, mode: 'insensitive' } } : {}),
        ...(filters.kaynak ? { kaynak: { contains: filters.kaynak, mode: 'insensitive' } } : {}),
        ...(filters.q
          ? {
              OR: [
                { adSoyad: { contains: filters.q, mode: 'insensitive' } },
                { telefon: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: { id: true, telefon: true },
      take: 5000,
    })
    customers.forEach((customer) => {
      const normalized = normalizePhone(customer.telefon)
      if (normalized.length >= 10) recipients.push({ customerId: customer.id, toPhone: normalized })
    })
  }

  // Selected customers must belong to the sender's office (or be shared with it).
  const pickedIds = [...new Set(recipients.map((r) => r.customerId).filter((id): id is string => !!id))]
  if (pickedIds.length && (await prisma.customer.count({ where: withCustomerOffice(member, { id: { in: pickedIds } }) })) !== pickedIds.length)
    return NextResponse.json({ error: 'Seçilen müşterilerden biri başka bir ofise ait' }, { status: 403 })
  if (!recipients.length) return NextResponse.json({ error: 'Gönderilecek geçerli numara bulunamadı' }, { status: 400 })

  const uniqueRecipients = Array.from(new Map(recipients.map((r) => [r.toPhone, r])).values())
  const results: Array<{ toPhone: string; ok: boolean; messageId?: string; error?: string }> = []
  for (let i = 0; i < uniqueRecipients.length; i += 1) {
    const recipient = uniqueRecipients[i]
    const result = carousel
      ? await sendCarouselTemplate(config, {
          toPhone: recipient.toPhone,
          templateName: carousel.templateName,
          languageCode: carousel.languageCode,
          bodyParams: Array.isArray(carousel.bodyParams) ? (carousel.bodyParams as string[]) : [],
          cards: carousel.cards.map((c) => ({
            imageUrl: resolvePublicImageUrl(c.imageUrl, baseUrl),
            bodyParams: Array.isArray(c.bodyParams) ? (c.bodyParams as string[]) : [],
            buttons: Array.isArray(c.buttons) ? (c.buttons as unknown as CarouselButton[]) : [],
          })),
        })
      : await sendSimpleTemplate(config, {
          toPhone: recipient.toPhone,
          templateName,
          languageCode,
          bodyParams,
        })

    await prisma.whatsappMessageLog.create({
      data: {
        carouselId: carousel?.id || logTemplateId,
        customerId: recipient.customerId || null,
        campaignId,
        toPhone: recipient.toPhone,
        templateName: carousel?.templateName || templateName,
        status: result.ok ? 'SENT' : 'FAILED',
        mode,
        messageId: result.messageId || null,
        errorMessage: result.ok ? null : result.error || 'Bilinmeyen hata',
        responseJson: result.response ? (result.response as object) : undefined,
        createdByUserId: me.id,
      },
    })
    if (campaignId) {
      await prisma.whatsappAudienceSnapshot.create({
        data: {
          campaignId,
          customerId: recipient.customerId || null,
          toPhone: recipient.toPhone,
          status: result.ok ? 'SENT' : 'FAILED',
          payloadJson: { mode, savedTemplateId: logTemplateId, templateName: carousel?.templateName || templateName },
        },
      })
    }
    results.push({ toPhone: recipient.toPhone, ok: result.ok, messageId: result.messageId, error: result.error })
    if ((i + 1) % batchSize === 0 && intervalMs > 0) await delayMs(intervalMs)
  }

  if (campaignId) {
    await prisma.whatsappCampaign.update({
      where: { id: campaignId },
      data: {
        status: results.some((x) => !x.ok) ? 'PARTIAL' : 'SENT',
      },
    })
  }

  return NextResponse.json({
    ok: true,
    campaignId,
    total: results.length,
    sent: results.filter((x) => x.ok).length,
    failed: results.filter((x) => !x.ok).length,
    items: results,
  })
}
