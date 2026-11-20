import { prisma } from '@/lib/db'
import { allRecords } from '@/lib/access-control'
import { HQ_OFFICE_ID, withCustomerOffice } from '@/lib/office-scope'
import { isActiveTalep, scoreTalepWithProperty } from '@/lib/smart-match/scoring'
import type { PropertyLike, TalepLike } from '@/lib/smart-match/types'
import { talepSummary } from '@/lib/talep-summary'
import { loadMatchRates } from '@/lib/smart-match/rates'

export const MIN_MATCH_SCORE = 50

type Member = { id: string; role: string; officeId: string; isHeadquarters: boolean; networkAdmin: boolean }

export type CustomerMatch = {
  customer: { id: string; adSoyad: string; telefon: string; whatsappOptOut: boolean; advisor: string | null }
  talepId: string
  need: string
  score: number
  reasons: string[]
  sameOffice: boolean
}

/**
 * Customers whose active request fits one property (a listing or a property a customer offered us),
 * scored with the smart-match rules. Own-office customers are named; other offices are only counted.
 */
export async function findCustomersForProperty(member: Member, property: PropertyLike, options: { excludeCustomerId?: string } = {}) {
  const customers = await prisma.customer.findMany({
    where: {
      OR: [{ durum: null }, { durum: { not: 'Pasif' } }],
      NOT: { talepler: { equals: [] } },
      ...(options.excludeCustomerId ? { id: { not: options.excludeCustomerId } } : {}),
    },
    select: { id: true, adSoyad: true, telefon: true, whatsappOptOut: true, officeId: true, advisorId: true, talepler: true, advisor: { select: { firstName: true, lastName: true } } },
  })
  const visibleIds = new Set(
    member.networkAdmin
      ? customers.map((c) => c.id)
      : (await prisma.customer.findMany({ where: withCustomerOffice(member, { id: { in: customers.map((c) => c.id) } }), select: { id: true } })).map((c) => c.id),
  )
  const rates = await loadMatchRates()
  const matches: CustomerMatch[] = []
  let otherOffices = 0
  for (const c of customers) {
    const talepler = (Array.isArray(c.talepler) ? c.talepler : []) as TalepLike[]
    let best: { talep: TalepLike; score: number; reasons: string[] } | null = null
    for (const t of talepler) {
      if (!t || typeof t !== 'object' || !isActiveTalep(t)) continue
      const result = scoreTalepWithProperty(t, property, rates)
      if (result.score >= MIN_MATCH_SCORE && (!best || result.score > best.score))
        best = { talep: t, score: result.score, reasons: result.parts.filter((x) => x.matched).map((x) => x.label) }
    }
    if (!best) continue
    if (!visibleIds.has(c.id)) {
      otherOffices++
      continue
    }
    // Advisors see their own customers unless they manage the office.
    if (!allRecords(member.role) && c.advisorId && c.advisorId !== member.id) continue
    matches.push({
      customer: { id: c.id, adSoyad: c.adSoyad, telefon: c.telefon, whatsappOptOut: c.whatsappOptOut, advisor: c.advisor ? [c.advisor.firstName, c.advisor.lastName].filter(Boolean).join(' ') : null },
      talepId: best.talep.id || '',
      need: talepSummary(best.talep),
      score: best.score,
      reasons: best.reasons,
      sameOffice: (c.officeId ?? HQ_OFFICE_ID) === member.officeId,
    })
  }
  matches.sort((a, b) => b.score - a.score)
  return { matches: matches.slice(0, 50), total: matches.length, otherOffices }
}

/**
 * How many visible customers fit each property, for many properties at once (one customer load).
 * Uses the same visibility and scoring as findCustomersForProperty, so the badge and the list agree.
 */
export async function countCustomersForProperties(
  member: Member,
  items: Array<{ id: string; property: PropertyLike; excludeCustomerId?: string }>,
): Promise<Map<string, number>> {
  const counts = new Map(items.map((i) => [i.id, 0]))
  if (!items.length) return counts
  const visible = await prisma.customer.findMany({
    where: withCustomerOffice(member, { OR: [{ durum: null }, { durum: { not: 'Pasif' } }], NOT: { talepler: { equals: [] } } }),
    select: { id: true, advisorId: true, talepler: true },
  })
  const rates = await loadMatchRates()
  for (const c of visible) {
    if (!allRecords(member.role) && c.advisorId && c.advisorId !== member.id) continue
    const talepler = ((Array.isArray(c.talepler) ? c.talepler : []) as TalepLike[]).filter((t) => t && typeof t === 'object' && isActiveTalep(t))
    if (!talepler.length) continue
    for (const item of items) {
      if (item.excludeCustomerId === c.id) continue
      if (talepler.some((t) => scoreTalepWithProperty(t, item.property, rates).score >= MIN_MATCH_SCORE)) counts.set(item.id, (counts.get(item.id) ?? 0) + 1)
    }
  }
  return counts
}
