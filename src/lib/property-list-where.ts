import type { Prisma } from '@prisma/client'
import { FILTER_FEATURES, PROPERTY_CATEGORIES, canonicalListingKind, listingKindValues, roomCount, typeValuesOfCategory, type CategoryKey } from './property-taxonomy'

// One place that turns the listing filter form (URL parameters) into a database query,
// shared by the table view, the photo view and the map view.

export const PROPERTY_PAGE_SIZE = 24

export type PropertyListParams = {
  archive: boolean
  kind: string
  category: CategoryKey | ''
  type: string
  city: string
  district: string
  neighborhood: string
  minPrice?: number
  maxPrice?: number
  currency: string
  minM2?: number
  maxM2?: number
  rooms: string
  maxAge?: number
  minFloor?: number
  maxFloor?: number
  facade: string
  heating: string
  features: string[]
  q: string
  sort: string
  page: number
  view: 'list' | 'map'
}

type Raw = Record<string, string | string[] | undefined>

const text = (raw: Raw, key: string) => {
  const v = raw[key]
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? ''
}
const number = (raw: Raw, key: string) => {
  const digits = text(raw, key).replace(/[^\d-]/g, '')
  const n = Number(digits)
  return digits && Number.isFinite(n) ? n : undefined
}

export function parsePropertyListParams(raw: Raw): PropertyListParams {
  // `filter=sale|rent|sold` is the older link format used by the dashboard cards.
  const legacy = text(raw, 'filter').toLowerCase()
  const kind = text(raw, 'kind') || (legacy === 'sale' ? 'Satilik' : legacy === 'rent' ? 'Kiralik' : '')
  const category = text(raw, 'category')
  const featureParam = raw.features
  const features = (Array.isArray(featureParam) ? featureParam : featureParam ? featureParam.split(',') : []).map((f) => f.trim()).filter(Boolean)
  return {
    archive: legacy === 'sold' || text(raw, 'archive') === '1',
    kind: kind ? canonicalListingKind(kind) : '',
    category: PROPERTY_CATEGORIES.some((c) => c.key === category) ? (category as CategoryKey) : '',
    type: text(raw, 'type'),
    city: text(raw, 'city'),
    district: text(raw, 'district'),
    neighborhood: text(raw, 'neighborhood'),
    minPrice: number(raw, 'minPrice'),
    maxPrice: number(raw, 'maxPrice'),
    currency: text(raw, 'currency'),
    minM2: number(raw, 'minM2'),
    maxM2: number(raw, 'maxM2'),
    rooms: text(raw, 'rooms'),
    maxAge: number(raw, 'maxAge'),
    minFloor: number(raw, 'minFloor'),
    maxFloor: number(raw, 'maxFloor'),
    facade: text(raw, 'facade'),
    heating: text(raw, 'heating'),
    features: features.filter((f) => FILTER_FEATURES.some((x) => x.label === f)),
    q: text(raw, 'q'),
    sort: text(raw, 'sort'),
    page: Math.max(1, Math.floor(number(raw, 'page') ?? 1)),
    view: text(raw, 'view') === 'map' ? 'map' : 'list',
  }
}

const range = (min?: number, max?: number) => ({ ...(min != null ? { gte: min } : {}), ...(max != null ? { lte: max } : {}) })

export function buildPropertyListWhere(p: PropertyListParams): Prisma.PropertyWhereInput {
  const and: Prisma.PropertyWhereInput[] = [
    // Sold listings live in the archive only, like archived ones.
    p.archive ? { OR: [{ status: 'Sold' }, { deletedAt: { not: null } }] } : { deletedAt: null, status: { not: 'Sold' } },
  ]
  if (p.kind) and.push({ type: { in: listingKindValues(p.kind) } })
  if (p.type) and.push({ propertyType: p.type })
  else if (p.category) and.push({ propertyType: { in: typeValuesOfCategory(p.category) } })
  if (p.city) and.push({ city: { contains: p.city, mode: 'insensitive' } })
  if (p.district) and.push({ district: { contains: p.district, mode: 'insensitive' } })
  if (p.neighborhood) and.push({ neighborhood: { contains: p.neighborhood, mode: 'insensitive' } })
  if (p.minPrice != null || p.maxPrice != null) and.push({ price: range(p.minPrice, p.maxPrice) })
  if (p.currency) and.push({ currency: p.currency })
  if (p.minM2 != null || p.maxM2 != null) and.push({ sqftGross: range(p.minM2, p.maxM2) })
  if (p.rooms) {
    // Older listings only have a bedroom count; they still match "3+1" by that number.
    const count = roomCount(p.rooms)
    and.push({ OR: [{ rooms: p.rooms }, ...(count != null ? [{ rooms: null, bedrooms: count }, { rooms: '', bedrooms: count }] : [])] })
  }
  if (p.maxAge != null) and.push({ buildingAge: { lte: p.maxAge } })
  if (p.minFloor != null || p.maxFloor != null) and.push({ floor: range(p.minFloor, p.maxFloor) })
  if (p.heating) and.push({ heating: p.heating })
  if (p.facade) and.push({ OR: [{ extra: { path: ['featuresFacade'], array_contains: [p.facade] } }, { facade: p.facade }] })
  for (const label of p.features) {
    const group = FILTER_FEATURES.find((f) => f.label === label)!.group
    and.push({ extra: { path: [group], array_contains: [label] } })
  }
  if (p.q) {
    const contains = { contains: p.q, mode: 'insensitive' as const }
    and.push({ OR: [{ title: contains }, { id: p.q }, { address: contains }, { neighborhood: contains }, { district: contains }, { ownerName: contains }, { ownerPhone: contains }] })
  }
  return { AND: and }
}

export const PROPERTY_SORTS = [
  { value: '', label: 'En yeni' },
  { value: 'oldest', label: 'En eski' },
  { value: 'price-asc', label: 'Fiyat (artan)' },
  { value: 'price-desc', label: 'Fiyat (azalan)' },
  { value: 'm2-desc', label: 'm² (büyükten küçüğe)' },
  { value: 'updated', label: 'Son güncellenen' },
] as const

export function propertyListOrderBy(sort: string): Prisma.PropertyOrderByWithRelationInput[] {
  switch (sort) {
    case 'oldest':
      return [{ createdAt: 'asc' }]
    case 'price-asc':
      return [{ price: { sort: 'asc', nulls: 'last' } }, { createdAt: 'desc' }]
    case 'price-desc':
      return [{ price: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
    case 'm2-desc':
      return [{ sqftGross: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }]
    case 'updated':
      return [{ updatedAt: 'desc' }]
    default:
      return [{ createdAt: 'desc' }]
  }
}

/** Query string for a link that keeps the current filters and changes some of them. */
export function propertyListQuery(raw: Raw, changes: Record<string, string | null>): string {
  const next = new URLSearchParams()
  for (const [key, value] of Object.entries(raw)) {
    const v = Array.isArray(value) ? value.join(',') : value
    if (v) next.set(key, v)
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value == null || value === '') next.delete(key)
    else next.set(key, value)
  }
  const qs = next.toString()
  return qs ? `?${qs}` : ''
}
