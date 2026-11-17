import { PROPERTY_CATEGORIES } from './property-taxonomy'

export const OFFER_STATUSES = {
  NEW: 'Yeni',
  CONTACTED: 'İletişime geçildi',
  VISIT: 'Yerinde incelenecek',
  REVIEW: 'Değerlendiriliyor',
  AGREED: 'Anlaşıldı',
  DECLINED: 'Vazgeçildi',
  ARCHIVED: 'Arşivlendi',
} as const
export const OFFER_TYPES = ['Daire', 'Villa', 'Müstakil ev', 'Arsa', 'Tarla', 'İş yeri', 'Dükkan', 'Ofis', 'Depo', 'Bina', 'Diğer'] as const
/** Subtypes from the shared listing taxonomy are accepted as well as the older short list above. */
const TAXONOMY_TYPES = PROPERTY_CATEGORIES.flatMap((c) => c.types.map((t) => t.value))

export type OfferInput = {
  customerId: string
  title: string
  transactionType: 'SALE' | 'RENT'
  propertyType: string
  city: string
  district: string
  neighborhood: string
  address: string
  price: string | null
  currency: string
  area: number | null
  rooms: string
  parcel: string
  description: string
  notes: string
  photos: string[]
  status: keyof typeof OFFER_STATUSES
  /** Map position, when the advisor marked the property on the map. */
  latitude: number | null
  longitude: number | null
}
export function validatePropertyOffer(value: unknown): OfferInput {
  if (!value || typeof value !== 'object') throw new Error('Mülk bilgileri gerekli.')
  const b = value as Record<string, unknown>
  const str = (key: string, label: string, max: number, required = false) => {
    if (b[key] != null && typeof b[key] !== 'string') throw new Error(`${label} geçerli bir metin olmalı.`)
    const s = typeof b[key] === 'string' ? b[key].trim() : ''
    if ((required && !s) || s.length > max) throw new Error(`${label} ${required ? 'gerekli ve ' : ''}en fazla ${max} karakter olmalı.`)
    return s
  }
  const customerId = str('customerId', 'Müşteri', 100, true)
  const title = str('title', 'Başlık', 200, true)
  const city = str('city', 'İl / bölge', 100, true)
  if (!['SALE', 'RENT'].includes(String(b.transactionType))) throw new Error('Satılık veya kiralık seçin.')
  if (!OFFER_TYPES.includes(b.propertyType as (typeof OFFER_TYPES)[number]) && !TAXONOMY_TYPES.includes(String(b.propertyType)))
    throw new Error('Geçerli mülk türü seçin.')
  if (!['TRY', 'USD', 'EUR', 'GBP'].includes(String(b.currency))) throw new Error('Geçerli para birimi seçin.')
  if (typeof b.status !== 'string' || !Object.hasOwn(OFFER_STATUSES, b.status)) throw new Error('Geçerli durum seçin.')
  const rawPrice = b.price == null ? '' : String(b.price).trim()
  if (rawPrice && (!/^\d{1,15}(\.\d{1,2})?$/.test(rawPrice) || Number(rawPrice) <= 0))
    throw new Error('Fiyat pozitif olmalı ve en fazla iki ondalık basamak içermeli.')
  const area = b.area == null || b.area === '' ? null : Number(b.area)
  if (area !== null && (!Number.isFinite(area) || area <= 0 || area > 1e9)) throw new Error('Geçerli metrekare girin.')
  if (
    !Array.isArray(b.photos) ||
    b.photos.length > 20 ||
    b.photos.some((p) => typeof p !== 'string' || !/^\/api\/media\/offer_[a-f0-9-]+\.jpg$/.test(p))
  )
    throw new Error('En fazla 20 yüklenmiş fotoğraf eklenebilir.')
  if (new Set(b.photos).size !== b.photos.length) throw new Error('Aynı fotoğraf birden fazla eklenemez.')
  const coordinate = (key: string, limit: number) => {
    const raw = b[key]
    if (raw == null || raw === '') return null
    const n = Number(raw)
    if (!Number.isFinite(n) || Math.abs(n) > limit) throw new Error('Harita konumu geçersiz.')
    return n
  }
  const latitude = coordinate('latitude', 90)
  const longitude = coordinate('longitude', 180)
  if ((latitude === null) !== (longitude === null)) throw new Error('Harita konumu eksik.')
  return {
    customerId,
    title,
    city,
    transactionType: b.transactionType as OfferInput['transactionType'],
    propertyType: b.propertyType as string,
    district: str('district', 'İlçe', 100),
    neighborhood: str('neighborhood', 'Mahalle', 150),
    address: str('address', 'Adres', 1000),
    price: rawPrice || null,
    currency: b.currency as string,
    area,
    rooms: str('rooms', 'Oda', 40),
    parcel: str('parcel', 'Ada / parsel', 100),
    description: str('description', 'Mülk özellikleri', 10000),
    notes: str('notes', 'Görüşme notları', 10000),
    photos: b.photos as string[],
    status: b.status as OfferInput['status'],
    latitude,
    longitude,
  }
}
