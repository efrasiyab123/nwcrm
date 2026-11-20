import { currentAccess, allRecords } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { OFFER_STATUSES, validatePropertyOffer } from '@/lib/customer-property-offers'
import { activeDemands } from '@/lib/customer-demand-report'
import { talepSummary } from '@/lib/talep-summary'
import type { TalepItem } from '@/app/(admin)/customers/add/types/talep'
import { countCustomersForProperties } from '@/lib/property-customer-matches'
import { offerForMatching } from '@/lib/offer-access'
export async function GET(req: NextRequest) {
  try {
    if (!(await crmCurrentMember(req))) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 })
    const params = req.nextUrl.searchParams
    const q = (params.get('q') || '').trim().slice(0, 200)
    const status = params.get('status') || undefined
    if (status && !Object.hasOwn(OFFER_STATUSES, status)) return NextResponse.json({ error: 'Geçersiz durum' }, { status: 400 })
    const page = Math.max(1, Math.min(100000, Number(params.get('page')) || 1))
    if (!Number.isInteger(page)) return NextResponse.json({ error: 'Geçersiz sayfa' }, { status: 400 })
    const contains = { contains: q, mode: 'insensitive' as const }
    const where: Prisma.CustomerPropertyOfferWhereInput = {
      AND: [{ customer: customerOfficeWhere(actor) }, ...(!allRecords(actor.role) ? [{ customer: { advisorId: actor.id } }] : [])],
      customerId: params.get('customerId') || undefined,
      status,
      ...(q
        ? { OR: [{ title: contains }, { city: contains }, { district: contains }, { neighborhood: contains }, { customer: { adSoyad: contains } }] }
        : {}),
    }
    // Map view: every matching offer that has a position, without paging.
    if (params.get('map') === '1') {
      const points = await prisma.customerPropertyOffer.findMany({
        where: { AND: [where, { latitude: { not: null } }, { longitude: { not: null } }] },
        select: { id: true, title: true, latitude: true, longitude: true, customerId: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      })
      const located = points.length
      const total = await prisma.customerPropertyOffer.count({ where })
      return NextResponse.json({ points, located, total })
    }
    const [items, total] = await Promise.all([
      prisma.customerPropertyOffer.findMany({
        where,
        include: { customer: { select: { id: true, adSoyad: true, talepler: true } }, createdBy: { select: { firstName: true, lastName: true, email: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * 24,
        take: 24,
      }),
      prisma.customerPropertyOffer.count({ where }),
    ])
    // Many owners also want something in return ("bunu sat, şunu arıyorum"): show their active requests on the card.
    const withDemands = items.map(({ customer: { talepler, ...customer }, ...offer }) => ({
      ...offer,
      customer,
      customerDemands: activeDemands(talepler).map((t) => ({
        id: typeof t.id === 'string' ? t.id : '',
        summary: talepSummary(t as Partial<TalepItem>),
        takas: t.takasTeklifId === offer.id,
      })),
    }))
    // "Arayan müşteriler" badge: how many of our customers are looking for something like this.
    const buyerCounts = await countCustomersForProperties(
      actor,
      withDemands.map((o) => ({ id: o.id, property: offerForMatching(o), excludeCustomerId: o.customerId })),
    )
    const withCounts = withDemands.map((o) => ({ ...o, buyerCount: buyerCounts.get(o.id) ?? 0 }))
    return NextResponse.json({ items: withCounts, total, page, pages: Math.max(1, Math.ceil(total / 24)) })
  } catch (e) {
    console.error('Property offers GET', e)
    return NextResponse.json({ error: 'Sunulan mülkler yüklenemedi' }, { status: 500 })
  }
}
export async function POST(req: NextRequest) {
  try {
    const member = await crmCurrentMember(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    let data
    try {
      data = validatePropertyOffer(await req.json())
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz bilgi' }, { status: 400 })
    }
    if (!(await prisma.customer.findUnique({ where: { id: data.customerId }, select: { id: true } })))
      return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 400 })
    if (
      data.photos.length !==
      (await prisma.storedMedia.count({ where: { mediaKey: { in: data.photos.map((p) => p.split('/').pop()!) }, mimeType: 'image/jpeg' } }))
    )
      return NextResponse.json({ error: 'Fotoğraflardan biri bulunamadı. Tekrar yükleyin.' }, { status: 400 })
    const offer = await prisma.$transaction(async (tx) => {
      const created = await tx.customerPropertyOffer.create({ data: { ...data, createdById: member.id } })
      await tx.personnelActionLog.create({
        data: {
          userId: member.id,
          action: 'CUSTOMER_PROPERTY_OFFER_CREATED',
          entityType: 'CUSTOMER_PROPERTY_OFFER',
          entityId: created.id,
          entityLabel: created.title,
          payload: { customerId: data.customerId, status: data.status },
        },
      })
      return created
    })
    return NextResponse.json(offer, { status: 201 })
  } catch (e) {
    console.error('Property offers POST', e)
    return NextResponse.json({ error: 'Mülk kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
