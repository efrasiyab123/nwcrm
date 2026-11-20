import { NextRequest, NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { allRecords, currentAccess } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { activeDemands } from '@/lib/customer-demand-report'
import { categoryOf, plainText } from '@/lib/property-taxonomy'
import { scoreTalepWithProperty } from '@/lib/smart-match/scoring'
import { loadMatchRates } from '@/lib/smart-match/rates'
import { MIN_MATCH_SCORE } from '@/lib/property-customer-matches'
import type { TalepLike } from '@/lib/smart-match/types'

// What customers are looking for: every active request ("talep") of the customers the
// signed-in member may see, as one searchable list. Shown next to the offered properties.

const PAGE_SIZE = 30
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const coordinate = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null)

export async function GET(req: NextRequest) {
  try {
    if (!(await crmCurrentMember(req))) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const params = req.nextUrl.searchParams
    const q = plainText((params.get('q') || '').slice(0, 200))
    const kind = plainText(params.get('islemTipi'))
    const category = categoryOf(params.get('kategori'))
    const page = Math.max(1, Math.floor(Number(params.get('page')) || 1))

    // Same visibility as the customer list: own office, and own customers for advisors.
    const where: Prisma.CustomerWhereInput = {
      AND: [customerOfficeWhere(actor), ...(!allRecords(actor.role) ? [{ advisorId: actor.id }] : [])],
      durum: { not: 'Pasif' },
    }
    const items: Array<Record<string, unknown>> = []
    // The request itself, kept beside each row so the listing match can be scored for the shown page.
    const talepOf = new Map<Record<string, unknown>, Record<string, unknown>>()
    let cursor: string | undefined
    for (;;) {
      const rows = await prisma.customer.findMany({
        where,
        select: { id: true, adSoyad: true, telefon: true, talepler: true, updatedAt: true },
        orderBy: { id: 'asc' },
        take: 1000,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      })
      for (const row of rows) {
        for (const t of activeDemands(row.talepler)) {
          if (kind && plainText(text(t.islemTipi)) !== kind) continue
          if (category && categoryOf(text(t.kategori)) !== category) continue
          const place = [t.sehir, t.ilce, t.mahalle, t.semtBolge].map(text).filter(Boolean)
          if (q && !plainText([row.adSoyad, row.telefon, ...place, text(t.kategori), text(t.aciklama), text(t.ozelKriterler)].join(' ')).includes(q)) continue
          const item: Record<string, unknown> = {
            customerId: row.id,
            customerName: row.adSoyad,
            customerPhone: row.telefon,
            talepId: text(t.id),
            islemTipi: text(t.islemTipi),
            kategori: text(t.kategori),
            place: place.join(' / '),
            butceMin: text(t.butceMin),
            butceMax: text(t.butceMax),
            paraBirimi: text(t.paraBirimi) || 'TRY',
            odaMin: text(t.odaMin),
            minM2: text(t.minM2),
            maxM2: text(t.maxM2),
            aciliyet: text(t.aciliyet),
            note: (text(t.aciklama) || text(t.ozelKriterler)).slice(0, 200),
            latitude: coordinate(t.lat),
            longitude: coordinate(t.lng),
            updatedAt: row.updatedAt,
          }
          items.push(item)
          talepOf.set(item, t)
        }
      }
      if (rows.length < 1000) break
      cursor = rows[rows.length - 1].id
    }
    // Most recently updated customers first.
    items.sort((a, b) => new Date(b.updatedAt as Date).getTime() - new Date(a.updatedAt as Date).getTime())

    if (params.get('map') === '1') {
      const located = items.filter((i) => i.latitude != null && i.longitude != null)
      return NextResponse.json({ points: located.slice(0, 500), located: located.length, total: items.length })
    }
    const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

    // Active listings that fit each request on this page, scored with the "Akıllı Eşleşme" rules.
    const [properties, rates] = await Promise.all([
      prisma.property.findMany({
        where: { deletedAt: null, status: { in: ['Active', 'Aktif'] } },
        select: {
          id: true, title: true, type: true, propertyType: true, status: true, city: true, district: true, neighborhood: true,
          price: true, currency: true, latitude: true, longitude: true, sqftGross: true, bedrooms: true, bathrooms: true, rooms: true,
        },
      }),
      loadMatchRates(),
    ])
    const listings = properties.map((p) => ({ ...p, price: p.price == null ? null : Number(p.price) }))
    const withMatches = pageItems.map((item) => {
      const raw = talepOf.get(item) ?? {}
      // Requests without a status count as active in this list; the scoring rules expect it spelled out.
      const talep = { ...raw, durum: text(raw.durum) || 'Aktif' } as TalepLike
      const fits = listings
        .map((p) => ({ id: p.id, title: p.title, score: Math.round(scoreTalepWithProperty(talep, p, rates).score) }))
        .filter((m) => m.score >= MIN_MATCH_SCORE)
        .sort((a, b) => b.score - a.score)
      return { ...item, customerId: String(item.customerId), takasOfferId: text(raw.takasTeklifId), matchCount: fits.length, topMatches: fits.slice(0, 5) }
    })
    // "Şunu arıyorum ama şu mülkümü de satabilirsiniz": properties the same customers offered us.
    const offers = await prisma.customerPropertyOffer.findMany({
      where: { customerId: { in: [...new Set(withMatches.map((i) => i.customerId))] }, status: { notIn: ['DECLINED', 'ARCHIVED'] } },
      select: { id: true, customerId: true, title: true, transactionType: true, price: true, currency: true, convertedPropertyId: true },
      orderBy: { createdAt: 'desc' },
    })
    const withOffers = withMatches.map((item) => ({
      ...item,
      customerOffers: offers
        .filter((o) => o.customerId === item.customerId)
        .map((o) => ({
          id: o.id,
          title: o.title,
          transactionType: o.transactionType,
          price: o.price == null ? null : Number(o.price),
          currency: o.currency,
          convertedPropertyId: o.convertedPropertyId,
          takas: o.id === item.takasOfferId,
        })),
    }))
    return NextResponse.json({ items: withOffers, total: items.length, page, pageSize: PAGE_SIZE })
  } catch (e) {
    console.error('Customer demands error:', e)
    return NextResponse.json({ error: 'Talepler yüklenemedi' }, { status: 500 })
  }
}
