import type { Prisma } from '@prisma/client'

export function buildCustomerListWhere(
  params: Record<string, string | string[] | undefined>
): Prisma.CustomerWhereInput {
  const where: Prisma.CustomerWhereInput = {}
  const adSoyad = typeof params.adSoyad === 'string' ? params.adSoyad.trim() : ''
  if (adSoyad) where.adSoyad = { contains: adSoyad, mode: 'insensitive' }
  const tip = typeof params.tip === 'string' ? params.tip.trim() : ''
  // "Kişi" was the label once sent by the filter; records store "Kisi".
  if (tip) where.tip = tip === 'Kişi' ? 'Kisi' : tip
  const rol = typeof params.rol === 'string' ? params.rol.trim().toUpperCase() : ''
  // Owners created before the merge carry tip "Malik" instead of the role.
  // A customer who owns a listing or has offered us a property is an owner too, even without the role.
  if (rol === 'OWNER')
    where.OR = [{ roles: { has: 'OWNER' } }, { tip: 'Malik' }, { ownedProperties: { some: {} } }, { propertyOffers: { some: {} } }]
  else if (['BUYER', 'TENANT', 'INVESTOR'].includes(rol)) where.roles = { has: rol }
  const durum = typeof params.durum === 'string' ? params.durum.trim() : ''
  if (durum) where.durum = durum
  const sehir = typeof params.sehir === 'string' ? params.sehir.trim() : ''
  if (sehir) where.sehir = { contains: sehir, mode: 'insensitive' }
  const ilce = typeof params.ilce === 'string' ? params.ilce.trim() : ''
  if (ilce) where.ilce = { contains: ilce, mode: 'insensitive' }
  const mahalle = typeof params.mahalle === 'string' ? params.mahalle.trim() : ''
  if (mahalle) where.mahalle = { contains: mahalle, mode: 'insensitive' }
  const aralikMin = typeof params.aralikMin === 'string' ? params.aralikMin.trim() : ''
  if (aralikMin) where.aralikMin = { contains: aralikMin, mode: 'insensitive' }
  const aralikMax = typeof params.aralikMax === 'string' ? params.aralikMax.trim() : ''
  if (aralikMax) where.aralikMax = { contains: aralikMax, mode: 'insensitive' }
  const kaynak = typeof params.kaynak === 'string' ? params.kaynak.trim() : ''
  if (kaynak) where.kaynak = { contains: kaynak, mode: 'insensitive' }
  return where
}

/** @deprecated use buildCustomerListWhere */
export const buildWhere = buildCustomerListWhere
