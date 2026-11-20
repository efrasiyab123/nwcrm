import { distanceKm, hasCoordinates } from '@/lib/geo'
import { categoryOf, plainText, roomCount } from '@/lib/property-taxonomy'
import type { FxRates, PropertyLike, ScorePart, ScoreResult, TalepLike } from './types'

function toNumber(input: unknown): number | null {
  if (typeof input === 'number' && Number.isFinite(input)) return input
  if (typeof input !== 'string') return null
  if (!input.trim()) return null
  const normalized = input.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

function inRange(value: number, min: number | null, max: number | null) {
  if (min != null && value < min) return false
  if (max != null && value > max) return false
  return true
}

/** Accent- and case-insensitive, so "Muratpaşa" from the map equals "Muratpasa" typed by hand. */
function eqIgnoreCase(a: string | null | undefined, b: string | null | undefined) {
  const left = plainText(a)
  return !!left && left === plainText(b)
}

/** Listing price expressed in the request's currency, or null when no rate is known. */
function priceInCurrency(price: number, from: string, to: string, rates?: FxRates): number | null {
  if (from === to) return price
  const fromRate = from === 'TRY' ? 1 : rates?.[from]
  const toRate = to === 'TRY' ? 1 : rates?.[to]
  if (!fromRate || !toRate) return null
  return (price * fromRate) / toRate
}

/** How far a listing price may be from the customer's budget. */
export const BUDGET_TOLERANCE = 0.2

/**
 * Price window for a request: from 20% under the lower bound to 20% over the upper bound.
 * A single figure ("5 milyon") is treated as the target, so it becomes 4–6 million.
 */
export function budgetRange(min: number | null, max: number | null): { min: number; max: number } | null {
  const low = min != null && min > 0 ? min : null
  const high = max != null && max > 0 ? max : null
  if (low == null && high == null) return null
  const from = low ?? high!
  const to = high ?? low!
  return { min: Math.min(from, to) * (1 - BUDGET_TOLERANCE), max: Math.max(from, to) * (1 + BUDGET_TOLERANCE) }
}

/** A request may name several places ("Selçuklu, Meram"); any one of them is enough. */
function anyPlaceMatches(wanted: string | null | undefined, actual: string | null | undefined) {
  return String(wanted || '')
    .split(/[,;/]|\s+(?:veya|ya da)\s+/i)
    .map((w) => w.trim())
    .filter(Boolean)
    .some((w) => eqIgnoreCase(w, actual))
}

export function isActiveTalep(talep: TalepLike): boolean {
  const durum = String(talep.durum || '').toLocaleLowerCase('tr-TR')
  return ['aktif', 'yeni', 'incelemede'].includes(durum)
}

export function scoreTalepWithProperty(talep: TalepLike, property: PropertyLike, rates?: FxRates): ScoreResult {
  const parts: ScorePart[] = []
  if (hasCoordinates(talep.lat, talep.lng) && typeof talep.radiusKm === 'number' && talep.radiusKm > 0) {
    const distance = hasCoordinates(property.latitude, property.longitude) ? distanceKm(talep.lat!, talep.lng!, property.latitude!, property.longitude!) : null
    const matched = distance !== null && distance <= talep.radiusKm
    parts.push({ key: 'radius', label: 'Arama bölgesi', score: 0, matched, reason: distance === null ? 'Mülk konumu bilinmiyor' : `${distance.toFixed(1)} km / ${talep.radiusKm} km yarıçap` })
    if (!matched) return { score: 0, parts }
  }
  const insideRadius = parts.some((p) => p.key === 'radius' && p.matched)

  const talepType = String(talep.islemTipi || '').toLocaleLowerCase('tr-TR')
  const propertyType = String(property.type || '').toLocaleLowerCase('tr-TR')
  const typeMatch =
    (talepType.includes('sat') && (propertyType.includes('sat') || propertyType.includes('sale'))) ||
    (talepType.includes('kira') && (propertyType.includes('kira') || propertyType.includes('rent')))
  parts.push({
    key: 'islemTipi',
    label: 'İşlem Tipi',
    score: typeMatch ? 20 : 0,
    matched: typeMatch,
    reason: typeMatch ? 'İşlem tipi uyumlu' : 'İşlem tipi farklı',
  })

  if (!typeMatch) return { score: 0, parts }
  const hasBudget = !!(talep.butceMin || talep.butceMax)
  const talepCurrency = talep.paraBirimi || 'TRY'
  const comparablePrice = property.price != null ? priceInCurrency(property.price, property.currency || 'TRY', talepCurrency, rates) : null
  if (hasBudget && property.price != null && comparablePrice === null) {
    parts.push({ key: 'currency', label: 'Para birimi', score: 0, matched: false, reason: 'Bütçe ve ilan farklı para biriminde; güncel kur bulunamadığı için karşılaştırılamadı.' })
    return { score: 0, parts }
  }
  // A request says "Konut"; a listing says "Villa". Both are compared by main category.
  const talepCategory = categoryOf(talep.kategori)
  const kategoriMatch = talepCategory ? talepCategory === categoryOf(property.propertyType) : eqIgnoreCase(talep.kategori, property.propertyType)
  parts.push({
    key: 'kategori',
    label: 'Kategori',
    score: kategoriMatch ? 12 : 0,
    matched: kategoriMatch,
    reason: kategoriMatch ? 'Kategori eşleşti' : 'Kategori farklı',
  })
  // Hard rule: someone looking for land is never offered an industrial unit or a flat.
  if (String(talep.kategori || '').trim() && !kategoriMatch) return { score: 0, parts }

  const cityMatch = anyPlaceMatches(talep.sehir, property.city)
  const districtMatch = anyPlaceMatches(talep.ilce, property.district)
  const neighborhoodMatch = anyPlaceMatches(talep.mahalle, property.neighborhood)
  parts.push({
    key: 'sehir',
    label: 'Şehir',
    score: cityMatch ? 15 : 0,
    matched: cityMatch,
  })
  parts.push({
    key: 'ilce',
    label: 'İlçe',
    score: districtMatch ? 10 : 0,
    matched: districtMatch,
  })
  parts.push({
    key: 'mahalle',
    label: 'Mahalle',
    score: neighborhoodMatch ? 8 : 0,
    matched: neighborhoodMatch,
  })
  // Hard rule: location decides. A stated district (or, without one, a stated city) must match,
  // unless the request was drawn as a radius on the map and the listing is inside it.
  if (!insideRadius) {
    if (String(talep.ilce || '').trim() && !districtMatch) return { score: 0, parts }
    if (!String(talep.ilce || '').trim() && String(talep.sehir || '').trim() && !cityMatch) return { score: 0, parts }
  }

  const range = budgetRange(toNumber(talep.butceMin), toNumber(talep.butceMax))
  // No budget stated: any priced listing fits, as before.
  const budgetMatch = comparablePrice != null && (range ? inRange(comparablePrice, range.min, range.max) : true)
  parts.push({
    key: 'butce',
    label: 'Bütçe',
    score: budgetMatch ? 15 : 0,
    matched: budgetMatch,
    reason: range ? `Bütçe ±%${Math.round(BUDGET_TOLERANCE * 100)}: ${Math.round(range.min).toLocaleString('tr-TR')} – ${Math.round(range.max).toLocaleString('tr-TR')}` : undefined,
  })
  // Hard rule: a 5 million budget is not shown a 2 million listing (nor a 9 million one).
  if (range && comparablePrice != null && !budgetMatch) return { score: 0, parts }

  const minM2 = toNumber(talep.minM2)
  const maxM2 = toNumber(talep.maxM2)
  const m2Match = property.sqftGross != null ? inRange(property.sqftGross, minM2, maxM2) : false
  parts.push({
    key: 'm2',
    label: 'm²',
    score: m2Match ? 8 : 0,
    matched: m2Match,
  })

  const odaMin = toNumber(talep.odaMin)
  const odaMax = toNumber(talep.odaMax)
  const propertyRooms = roomCount(property.rooms) ?? property.bedrooms
  const odaMatch = propertyRooms != null ? inRange(propertyRooms, odaMin, odaMax) : false
  parts.push({
    key: 'oda',
    label: 'Oda',
    score: odaMatch ? 6 : 0,
    matched: odaMatch,
  })

  const banyoMin = toNumber(talep.banyoMin)
  const banyoMatch = property.bathrooms != null ? inRange(property.bathrooms, banyoMin, null) : false
  parts.push({
    key: 'banyo',
    label: 'Banyo',
    score: banyoMatch ? 4 : 0,
    matched: banyoMatch,
  })

  const aciliyet = String(talep.aciliyet || '').toLocaleLowerCase('tr-TR')
  const urgencyBonus = aciliyet === 'acil' ? 2 : 0
  parts.push({
    key: 'aciliyetBonus',
    label: 'Aciliyet Bonusu',
    score: urgencyBonus,
    matched: urgencyBonus > 0,
  })

  const raw = parts.reduce((sum, p) => sum + p.score, 0)
  return { score: Math.max(0, Math.min(100, raw)), parts }
}
