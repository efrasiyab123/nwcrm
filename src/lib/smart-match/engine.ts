import { prisma } from '@/lib/db'
import { isActiveTalep, scoreTalepWithProperty } from './scoring'
import type { TalepLike } from './types'
import { getSmartMatchDelegate } from './delegate'

type RunResult = {
  total: number
  suggested: number
  partial: number
}

function readActiveTalep(talepler: unknown): TalepLike | null {
  if (!Array.isArray(talepler)) return null
  const first = talepler.find((t) => t && typeof t === 'object' && isActiveTalep(t as TalepLike))
  return first ? (first as TalepLike) : null
}

export async function runSmartMatch(topN = 30): Promise<RunResult> {
  const smartMatch = getSmartMatchDelegate()
  const [customers, properties] = await Promise.all([
    prisma.customer.findMany({
      where: {
        durum: 'Aktif',
        talepler: { not: null },
      },
      select: {
        id: true,
        adSoyad: true,
        talepler: true,
      },
      take: 1000,
    }),
    prisma.property.findMany({
      where: { deletedAt: null, status: { in: ['Active', 'Aktif'] } },
      select: {
        id: true,
        type: true,
        propertyType: true,
        status: true,
        city: true,
        district: true,
        neighborhood: true,
        price: true,
        currency: true,
        sqftGross: true,
        bedrooms: true,
        bathrooms: true,
      },
      take: 2000,
    }),
  ])

  let total = 0
  let suggested = 0
  let partial = 0

  for (const customer of customers) {
    const talep = readActiveTalep(customer.talepler)
    if (!talep) continue
    const talepId = talep.id || `talep-${customer.id}`

    const scored = properties
      .map((property) => ({
        property,
        result: scoreTalepWithProperty(talep, property),
      }))
      .filter((x) => x.result.score >= 50)
      .sort((a, b) => b.result.score - a.result.score)
      .slice(0, topN)

    for (const row of scored) {
      total += 1
      if (row.result.score >= 80) suggested += 1
      else partial += 1
      await smartMatch.upsert({
        where: {
          customerId_propertyId_talepId: {
            customerId: customer.id,
            propertyId: row.property.id,
            talepId,
          },
        },
        update: {
          score: row.result.score,
          scoreBreakdown: { parts: row.result.parts },
          status: row.result.score >= 80 ? 'SUGGESTED' : 'REVIEW',
        },
        create: {
          customerId: customer.id,
          propertyId: row.property.id,
          talepId,
          score: row.result.score,
          scoreBreakdown: { parts: row.result.parts },
          status: row.result.score >= 80 ? 'SUGGESTED' : 'REVIEW',
        },
      })
    }
  }

  return { total, suggested, partial }
}
