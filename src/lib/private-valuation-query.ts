import type { Prisma } from '@prisma/client'

/** Genel arama — taşınmaz, müşteri, rapor no, ada/parsel (tapu + mülk) */
export function privateValuationSearchOr(q: string): Prisma.PrivateValuationRequestWhereInput[] {
  const trimmed = q.trim()
  if (!trimmed) return []

  const insensitive = { contains: trimmed, mode: 'insensitive' as const }
  const jsonContains = (path: string[]) => ({
    path,
    string_contains: trimmed,
  })

  return [
    { propertyLabel: insensitive },
    { reportNo: insensitive },
    { region: insensitive },
    { notes: insensitive },
    { unitLabel: insensitive },
    { malikAdi: insensitive },
    { property: { title: insensitive } },
    { property: { is: { extra: jsonContains(['parselNo']) } } },
    { property: { is: { extra: jsonContains(['adaNo']) } } },
    { cashCari: { name: insensitive } },
    { customer: { adSoyad: insensitive } },
    { customer: { firmaAdi: insensitive } },
    { reportData: jsonContains(['tapu', 'parcelNo']) },
    { reportData: jsonContains(['tapu', 'blockNo']) },
    { reportData: jsonContains(['property', 'parcelNo']) },
    { reportData: jsonContains(['property', 'blockNo']) },
  ]
}

export function buildPrivateValuationTextFilter(q?: string | null): Prisma.PrivateValuationRequestWhereInput | undefined {
  const or = privateValuationSearchOr(q ?? '')
  return or.length > 0 ? { OR: or } : undefined
}
