import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { isActiveTalep, scoreTalepWithProperty } from './scoring'
import type { TalepLike } from './types'
import { getSmartMatchDelegate } from './delegate'
import { loadMatchRates } from './rates'

type RunResult = {
  total: number
  suggested: number
  partial: number
}

function readActiveTalepler(talepler: unknown): TalepLike[] {
  if (!Array.isArray(talepler)) return []
  return talepler.filter((t): t is TalepLike => !!t && typeof t === 'object' && isActiveTalep(t as TalepLike))
}

export async function runSmartMatch(topN = 30): Promise<RunResult> {
  getSmartMatchDelegate()
  const rates = await loadMatchRates()
  return prisma.$transaction(async tx => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(823742)`
  const smartMatch = tx.smartMatch
  await smartMatch.updateMany({ data: { score: 0 } })
  const [customers, properties] = await Promise.all([
    tx.customer.findMany({
      where: {
        durum: 'Aktif',
        talepler: { not: Prisma.DbNull },
      },
      select: {
        id: true,
        adSoyad: true,
        talepler: true,
      },

    }),
    tx.property.findMany({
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
        latitude: true,
        longitude: true,
        sqftGross: true,
        bedrooms: true,
        bathrooms: true,
        rooms: true,
      },

    }),
  ])

  let total = 0
  let suggested = 0
  let partial = 0

  for (const customer of customers) {
    for (const [index, talep] of readActiveTalepler(customer.talepler).entries()) {
      const talepId = talep.id || `talep-${customer.id}-${index}`

      const scored = properties
        .map((property) => ({
          property,
          result: scoreTalepWithProperty(talep, property, rates),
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
  }
  return { total, suggested, partial }
  }, { timeout: 120000 })
}
