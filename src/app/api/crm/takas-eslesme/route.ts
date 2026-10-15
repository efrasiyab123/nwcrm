import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { findExchangeMatches, type ExchangeCustomer, type OfferLike } from '@/lib/exchange-match'
import { talepSummary } from '@/lib/talep-summary'

// Exchange (takas) opportunities among the office's customers.
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const rows = await prisma.customer.findMany({
    where: withCustomerOffice(member, { OR: [{ durum: null }, { durum: { not: 'Pasif' } }], NOT: { talepler: { equals: [] } } }),
    select: { id: true, adSoyad: true, telefon: true, talepler: true, advisor: { select: { firstName: true, lastName: true } } },
  })
  const customers: ExchangeCustomer[] = rows.map((c) => ({ id: c.id, name: c.adSoyad, talepler: Array.isArray(c.talepler) ? (c.talepler as ExchangeCustomer['talepler']) : [] }))
  const offerRows = await prisma.customerPropertyOffer.findMany({
    where: { customerId: { in: rows.map((c) => c.id) }, status: { notIn: ['ARCHIVED', 'DECLINED'] } },
    select: { id: true, title: true, transactionType: true, propertyType: true, city: true, district: true, neighborhood: true, price: true, currency: true, area: true, rooms: true },
  })
  const offers = new Map<string, OfferLike>(offerRows.map((o) => [o.id, { ...o, price: o.price == null ? null : Number(o.price) }]))
  const { links, buyers, mutual } = findExchangeMatches(customers, offers)
  const info = new Map(rows.map((c) => [c.id, { id: c.id, name: c.adSoyad, phone: c.telefon, advisor: c.advisor ? [c.advisor.firstName, c.advisor.lastName].filter(Boolean).join(' ') : null }]))
  const price = (o: OfferLike) => (o.price == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: o.currency || 'TRY', maximumFractionDigits: 0 }).format(o.price))
  const side = (l: (typeof links)[number]) => ({ customer: info.get(l.customerId)!, gives: `${l.offer.title}${price(l.offer) ? ` · ${price(l.offer)}` : ''}`, wants: talepSummary(l.talep) })
  return NextResponse.json({
    exchangers: links.length,
    mutual: mutual.map((m) => ({ a: side(m.a), b: side(m.b), score: Math.round((m.aGetsScore + m.bGetsScore) / 2) })),
    buyers: buyers.map((b) => ({
      ...side(b.link),
      buyers: b.buyers.slice(0, 10).map((x) => ({ customer: info.get(x.customerId)!, wants: talepSummary(x.match.talep), score: Math.round(x.match.score) })),
      total: b.buyers.length,
    })),
  })
}
