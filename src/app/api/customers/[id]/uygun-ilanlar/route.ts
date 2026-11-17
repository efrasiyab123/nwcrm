import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { isActiveTalep, scoreTalepWithProperty } from '@/lib/smart-match/scoring'
import type { TalepLike } from '@/lib/smart-match/types'
import { resolveMediaUrl } from '@/lib/mediaRef'
import { loadMatchRates } from '@/lib/smart-match/rates'

// Best-fitting active listings across the network for one customer's requests,
// used to prefill a shared selection. Customer scope is enforced by src/proxy.ts.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAccess(req))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const { id } = await params
  const customer = await prisma.customer.findUnique({ where: { id }, select: { talepler: true } })
  if (!customer) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
  const talepler = ((Array.isArray(customer.talepler) ? customer.talepler : []) as TalepLike[]).filter((t) => t && typeof t === 'object' && isActiveTalep(t))
  if (!talepler.length) return NextResponse.json({ items: [] })
  const listings = await prisma.property.findMany({
    where: { deletedAt: null, status: { in: ['Active', 'Aktif'] } },
    select: { id: true, title: true, type: true, propertyType: true, status: true, city: true, district: true, neighborhood: true, price: true, currency: true, latitude: true, longitude: true, sqftGross: true, bedrooms: true, bathrooms: true, rooms: true, mainimage: true },
  })
  const rates = await loadMatchRates()
  const items = listings
    .map((p) => {
      const score = Math.max(...talepler.map((t) => scoreTalepWithProperty(t, p, rates).score))
      return { id: p.id, title: p.title, district: p.district, city: p.city, price: p.price, currency: p.currency, image: resolveMediaUrl(p.mainimage), score: Math.round(score) }
    })
    .filter((x) => x.score >= 50)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
  return NextResponse.json({ items })
}
