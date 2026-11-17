import type { Prisma } from '@prisma/client'
import { normalizedPhone } from './crm-workflow'

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>

/**
 * The customer already registered with this phone number, in any office.
 * Numbers are stored as typed ("0532 111 22 33", "+90 532…"), so the last ten digits are
 * compared in the database instead of loading every customer into memory.
 */
export async function findCustomerByPhone(db: Db, phone: string, exceptId?: string): Promise<{ id: string; officeId: string | null } | null> {
  const normalized = normalizedPhone(phone)
  // Too short to identify anyone (or empty): the phone is optional, so nothing to compare.
  if (normalized.length < 10) return null
  const tail = normalized.slice(-10)
  const rows = await db.$queryRaw<Array<{ id: string; telefon: string; officeId: string | null }>>`
    SELECT "id", "telefon", "officeId" FROM "Customer"
    WHERE right(regexp_replace("telefon", '[^0-9]', '', 'g'), 10) = ${tail}
    LIMIT 20`
  return rows.find((row) => row.id !== exceptId && normalizedPhone(row.telefon) === normalized) ?? null
}
