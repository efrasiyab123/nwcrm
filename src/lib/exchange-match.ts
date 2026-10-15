import { isActiveTalep, scoreTalepWithProperty } from './smart-match/scoring'
import type { PropertyLike, TalepLike } from './smart-match/types'

// Exchange (takas) matching on top of the smart-match rules:
// - buyers: other customers whose request fits the property an exchanger gives,
// - mutual: two exchangers who each give what the other is looking for.

export const MATCH_THRESHOLD = 50

export type OfferLike = {
  id: string
  title: string
  transactionType: string
  propertyType: string
  city: string
  district: string
  neighborhood: string
  price: number | null
  currency: string
  area: number | null
  rooms: string
}
export type ExchangeCustomer = { id: string; name: string; talepler: Array<TalepLike & { takasTeklifId?: string }> }
export type ExchangeLink = { customerId: string; talep: TalepLike & { takasTeklifId?: string }; offer: OfferLike }

/** "3+1" → 3 bedrooms; "Stüdyo" / "1+0" → 1. */
export function roomsFromText(rooms: string): number | null {
  const m = rooms.match(/(\d+)\s*\+\s*(\d+)/)
  if (m) return Math.max(1, Number(m[1]))
  const n = Number(rooms.replace(/[^\d]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : /stüdyo|studio/i.test(rooms) ? 1 : null
}

/** Offer subtypes map to the request categories used by the scoring rules. */
export function offerCategory(propertyType: string) {
  if (['Arsa', 'Tarla'].includes(propertyType)) return 'Arsa'
  if (['İş yeri', 'Dükkan', 'Ofis', 'Depo', 'Bina'].includes(propertyType)) return 'Ticari'
  return 'Konut'
}

export function offerAsProperty(o: OfferLike): PropertyLike {
  return {
    id: o.id,
    type: o.transactionType === 'RENT' ? 'Kiralık' : 'Satılık',
    propertyType: offerCategory(o.propertyType),
    status: 'Active',
    city: o.city || null,
    district: o.district || null,
    neighborhood: o.neighborhood || null,
    price: o.price,
    currency: o.currency,
    sqftGross: o.area,
    bedrooms: roomsFromText(o.rooms),
    bathrooms: null,
    latitude: null,
    longitude: null,
  }
}

export function exchangeLinks(customers: ExchangeCustomer[], offers: Map<string, OfferLike>): ExchangeLink[] {
  return customers.flatMap((c) =>
    c.talepler
      .filter((t) => t && t.takasTeklifId && isActiveTalep(t) && offers.has(t.takasTeklifId))
      .map((t) => ({ customerId: c.id, talep: t, offer: offers.get(t.takasTeklifId!)! })),
  )
}

/**
 * Stricter than the general smart-match threshold: an exchange is a big commitment, so a
 * district or budget the customer stated must actually match. Returns the score, or 0.
 */
export function exchangeFit(talep: TalepLike, property: PropertyLike) {
  const { score, parts } = scoreTalepWithProperty(talep, property)
  const ok = (key: string) => parts.find((p) => p.key === key)?.matched
  if (score < MATCH_THRESHOLD) return 0
  if (talep.ilce && !ok('ilce')) return 0
  if ((talep.butceMin || talep.butceMax) && !ok('butce')) return 0
  return score
}

const best = (talepler: TalepLike[], property: PropertyLike) => {
  let top: { talep: TalepLike; score: number } | null = null
  for (const t of talepler) {
    if (!t || !isActiveTalep(t)) continue
    const score = exchangeFit(t, property)
    if (score && (!top || score > top.score)) top = { talep: t, score }
  }
  return top
}

export function findExchangeMatches(customers: ExchangeCustomer[], offers: Map<string, OfferLike>) {
  const links = exchangeLinks(customers, offers)
  const buyers = links.map((link) => {
    const property = offerAsProperty(link.offer)
    const list = customers
      .filter((c) => c.id !== link.customerId)
      .map((c) => ({ customerId: c.id, match: best(c.talepler, property) }))
      .filter((x): x is { customerId: string; match: { talep: TalepLike; score: number } } => !!x.match)
      .sort((a, b) => b.match.score - a.match.score)
    return { link, buyers: list }
  })
  const mutual: Array<{ a: ExchangeLink; b: ExchangeLink; aGetsScore: number; bGetsScore: number }> = []
  for (let i = 0; i < links.length; i++)
    for (let j = i + 1; j < links.length; j++) {
      const a = links[i], b = links[j]
      if (a.customerId === b.customerId) continue
      const aGets = exchangeFit(a.talep, offerAsProperty(b.offer))
      const bGets = exchangeFit(b.talep, offerAsProperty(a.offer))
      if (aGets && bGets) mutual.push({ a, b, aGetsScore: aGets, bGetsScore: bGets })
    }
  mutual.sort((x, y) => y.aGetsScore + y.bGetsScore - (x.aGetsScore + x.bGetsScore))
  return { links, buyers, mutual }
}
