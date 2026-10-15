import { Prisma } from '@prisma/client'

import { BULK_FILTERS, IMPORT_SOURCE } from './customer-bulk-filters'

export { BULK_FILTERS, IMPORT_SOURCE, type BulkFilter } from './customer-bulk-filters'

export function bulkFilterWhere(filter: string, q = '', advisorId = ''): Prisma.CustomerWhereInput {
  const and: Prisma.CustomerWhereInput[] = [{ OR: [{ durum: null }, { durum: { not: 'Pasif' } }] }]
  if (filter === 'danismansiz') and.push({ advisorId: null })
  if (filter === 'rehber') and.push({ kaynak: IMPORT_SOURCE })
  if (filter === 'rehber-dokunulmamis')
    and.push({ kaynak: IMPORT_SOURCE }, { OR: [{ talepler: { equals: [] } }, { talepler: { equals: Prisma.DbNull } }, { talepler: { equals: Prisma.JsonNull } }] }, { meetings: { none: {} } }, { propertyOffers: { none: {} } })
  if (advisorId === 'yok') and.push({ advisorId: null })
  else if (advisorId) and.push({ advisorId })
  const term = q.trim()
  if (term) and.push({ OR: [{ adSoyad: { contains: term, mode: 'insensitive' } }, { telefon: { contains: term } }, { firmaAdi: { contains: term, mode: 'insensitive' } }] })
  return { AND: and }
}

/** Round-robin split: customer i goes to advisor i mod n, so everyone gets an equal share. */
export function distribute<T>(ids: T[], advisorIds: string[]) {
  const plan = new Map<string, T[]>(advisorIds.map((a) => [a, []]))
  ids.forEach((id, i) => plan.get(advisorIds[i % advisorIds.length])!.push(id))
  return plan
}
