import type { Prisma } from '@prisma/client'
import { defaultTalep, normalizeTalep, type TalepItem } from '@/app/(admin)/customers/add/types/talep'

// Customer profile quick actions append to one record without resending the whole
// customer form, so two people adding notes at once do not overwrite each other.

export const MAX_TALEP = 5
export const REMINDER_TASK_TYPES = ['Musteri Aramasi', 'Ev Gosterme', 'Saha Ziyareti', 'Sozlesme Hazirlama', 'Diger'] as const
export const TALEP_ISLEM_TIPLERI = ['Satılık', 'Kiralık', 'Günlük Kiralık', 'Devren'] as const
export const TALEP_KATEGORILERI = ['Konut', 'Ticari', 'Arsa', 'Turistik', 'Devremulk'] as const

/** A request may point at the property the customer offers in exchange (takas). */
export type QuickTalep = TalepItem & { takasTeklifId?: string }

export function validateQuickTalep(value: unknown, id: string): QuickTalep {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Talep bilgileri gerekli.')
  // Only known form fields are kept; links such as takasTeklifId are set by the server.
  const known = Object.keys(defaultTalep(id))
  const talep = Object.fromEntries(Object.entries(normalizeTalep(value as Record<string, unknown>, id)).filter(([key]) => known.includes(key))) as TalepItem
  talep.id = id
  if (!TALEP_ISLEM_TIPLERI.includes(talep.islemTipi as (typeof TALEP_ISLEM_TIPLERI)[number])) throw new Error('İşlem tipini seçin.')
  if (!TALEP_KATEGORILERI.includes(talep.kategori as (typeof TALEP_KATEGORILERI)[number])) throw new Error('Kategoriyi seçin.')
  if (!talep.sehir.trim() && talep.lat == null) throw new Error('Şehir seçin veya haritada bölge belirleyin.')
  for (const [key, text] of Object.entries(talep)) {
    if (typeof text === 'string' && text.length > 2000) throw new Error(`${key} alanı çok uzun.`)
  }
  return talep
}

/** Roles drive the owner list and preference panel; both copies are kept in step. */
export async function addCustomerRoles(tx: Prisma.TransactionClient, customerId: string, current: string[], add: string[]) {
  const roles = [...new Set([...current, ...add])]
  if (roles.length === current.length) return
  await tx.customer.update({ where: { id: customerId }, data: { roles } })
  const preference = await tx.crmCustomerPreference.findUnique({ where: { customerId } })
  if (preference && preference.data && typeof preference.data === 'object' && !Array.isArray(preference.data)) {
    const data = preference.data as Record<string, unknown>
    const existing = Array.isArray(data.roles) ? data.roles.filter((r): r is string => typeof r === 'string') : []
    await tx.crmCustomerPreference.update({ where: { customerId }, data: { data: { ...data, roles: [...new Set([...existing, ...add])] } } })
  }
}

export const roleForTalep = (islemTipi: string) => (islemTipi === 'Satılık' || islemTipi === 'Devren' ? 'BUYER' : 'TENANT')

/** Locks the customer row so concurrent appends to the JSON lists are serialised. */
export async function lockCustomer(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT "id" FROM "Customer" WHERE "id" = ${id} FOR UPDATE`
  return tx.customer.findUnique({ where: { id }, select: { id: true, adSoyad: true, talepler: true, timeline: true, roles: true } })
}

export const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
