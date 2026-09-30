import type { Prisma, PrismaClient } from '@prisma/client'
import { createCustomerSearch } from './customer-search'

/** Search before pagination; scan small, permission-scoped batches instead of loading all records. */
export async function applyCustomerSearch(
  db: Pick<PrismaClient, 'customer'>,
  where: Prisma.CustomerWhereInput,
  query: string | string[] | undefined,
): Promise<Prisma.CustomerWhereInput> {
  if (typeof query !== 'string' || !query.trim()) return where
  const matches = createCustomerSearch(query)
  const ids: string[] = []
  let cursor: string | undefined
  for (;;) {
    const batch = await db.customer.findMany({
      where,
      select: { id: true, adSoyad: true, firmaAdi: true, telefon: true, telefon2: true, email: true, sehir: true, ilce: true, mahalle: true, etiketler: true, ozelNot: true, talepler: true },
      orderBy: { id: 'asc' }, take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })
    for (const customer of batch) if (matches(customer)) ids.push(customer.id)
    if (batch.length < 500) break
    cursor = batch[batch.length - 1].id
  }
  return { AND: [where, { id: { in: ids } }] }
}
