import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { allRecords, currentAccess } from '@/lib/access-control'
import { HQ_OFFICE_ID, withCustomerOffice } from '@/lib/office-scope'
import { isActiveTalep, scoreTalepWithProperty } from '@/lib/smart-match/scoring'
import type { TalepLike } from '@/lib/smart-match/types'
import { talepSummary } from '@/lib/talep-summary'
import { loadMatchRates } from '@/lib/smart-match/rates'

const MIN_SCORE = 50

/**
 * Customers whose active request fits one listing, scored with the smart-match rules.
 * Own-office customers are named; matching needs in other offices are only counted.
 */
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const propertyId = req.nextUrl.searchParams.get('propertyId') || ''
  const p = await prisma.property.findFirst({
    where: { id: propertyId, deletedAt: null },
    select: { id: true, title: true, type: true, propertyType: true, status: true, city: true, district: true, neighborhood: true, price: true, currency: true, latitude: true, longitude: true, sqftGross: true, bedrooms: true, bathrooms: true },
  })
  if (!p) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
  const property = { ...p, price: p.price == null ? null : Number(p.price) }
  const customers = await prisma.customer.findMany({
    where: { OR: [{ durum: null }, { durum: { not: 'Pasif' } }], NOT: { talepler: { equals: [] } } },
    select: { id: true, adSoyad: true, telefon: true, whatsappOptOut: true, officeId: true, advisorId: true, talepler: true, advisor: { select: { firstName: true, lastName: true } } },
  })
  const visibleIds = new Set(
    member.networkAdmin
      ? customers.map((c) => c.id)
      : (await prisma.customer.findMany({ where: withCustomerOffice(member, { id: { in: customers.map((c) => c.id) } }), select: { id: true } })).map((c) => c.id),
  )
  const rates = await loadMatchRates()
  const mine: Array<Record<string, unknown> & { score: number }> = []
  let otherOffices = 0
  for (const c of customers) {
    const talepler = (Array.isArray(c.talepler) ? c.talepler : []) as TalepLike[]
    let best: { talep: TalepLike; score: number; reasons: string[] } | null = null
    for (const t of talepler) {
      if (!t || typeof t !== 'object' || !isActiveTalep(t)) continue
      const result = scoreTalepWithProperty(t, property, rates)
      if (result.score >= MIN_SCORE && (!best || result.score > best.score))
        best = { talep: t, score: result.score, reasons: result.parts.filter((x) => x.matched).map((x) => x.label) }
    }
    if (!best) continue
    if (!visibleIds.has(c.id)) {
      otherOffices++
      continue
    }
    // Advisors see their own customers unless they manage the office.
    if (!allRecords(member.role) && c.advisorId && c.advisorId !== member.id) continue
    mine.push({
      customer: { id: c.id, adSoyad: c.adSoyad, telefon: c.telefon, whatsappOptOut: c.whatsappOptOut, advisor: c.advisor ? [c.advisor.firstName, c.advisor.lastName].filter(Boolean).join(' ') : null },
      talepId: best.talep.id || '',
      need: talepSummary(best.talep),
      score: best.score,
      reasons: best.reasons,
      sameOffice: (c.officeId ?? HQ_OFFICE_ID) === member.officeId,
    })
  }
  mine.sort((a, b) => b.score - a.score)
  return NextResponse.json({
    property: { id: p.id, title: p.title, price: property.price, currency: p.currency, district: p.district, city: p.city },
    matches: mine.slice(0, 50),
    total: mine.length,
    otherOffices,
  })
}
