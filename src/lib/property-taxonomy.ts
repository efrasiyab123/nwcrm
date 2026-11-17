// Single source for listing categories, subtypes and feature lists.
// The listing form, the filters, customer offers and smart matching all read from here,
// so a type added once is available everywhere.

export type CategoryKey = 'Konut' | 'Ticari' | 'Arsa' | 'Turistik' | 'Devremulk'

type TypeOption = { value: string; label: string }

/** `value` is what the database stores; older listings already use the unaccented values. */
export const PROPERTY_CATEGORIES: Array<{ key: CategoryKey; label: string; types: TypeOption[] }> = [
  {
    key: 'Konut',
    label: 'Konut',
    types: [
      { value: 'Daire', label: 'Daire' },
      { value: 'Rezidans', label: 'Rezidans' },
      { value: 'Villa', label: 'Villa' },
      { value: 'Mustakil Ev', label: 'Müstakil Ev' },
      { value: 'Dublex', label: 'Dubleks' },
      { value: 'Triplex', label: 'Tripleks' },
      { value: 'Penthouse', label: 'Çatı Katı / Penthouse' },
      { value: 'Bahceli Ev', label: 'Bahçe Katı / Bahçeli Ev' },
      { value: 'Yazlik', label: 'Yazlık' },
      { value: 'Kosk', label: 'Köşk' },
      { value: 'Yali', label: 'Yalı' },
      { value: 'Yali Dairesi', label: 'Yalı Dairesi' },
      { value: 'Bungalov', label: 'Bungalov' },
      { value: 'Loft', label: 'Loft' },
      { value: 'Prefabrik', label: 'Prefabrik' },
      { value: 'Ciftlik Evi', label: 'Çiftlik Evi' },
    ],
  },
  {
    key: 'Ticari',
    label: 'İş Yeri',
    types: [
      { value: 'Dukkan', label: 'Dükkan' },
      { value: 'Magaza', label: 'Mağaza' },
      { value: 'Ofis', label: 'Ofis / Büro' },
      { value: 'Plaza Kati', label: 'Plaza Katı' },
      { value: 'Depo', label: 'Depo' },
      { value: 'Atolye', label: 'Atölye' },
      { value: 'Imalathane', label: 'İmalathane' },
      { value: 'Fabrika', label: 'Fabrika' },
      { value: 'Restoran Kafe', label: 'Restoran / Kafe' },
      { value: 'Akaryakit Istasyonu', label: 'Akaryakıt İstasyonu' },
      { value: 'Komple Bina', label: 'Komple Bina' },
      { value: 'Is Yeri', label: 'İş Yeri (diğer)' },
    ],
  },
  {
    key: 'Arsa',
    label: 'Arsa / Tarla',
    types: [
      { value: 'Arsa', label: 'Arsa' },
      { value: 'Konut Imarli Arsa', label: 'Konut İmarlı Arsa' },
      { value: 'Ticari Imarli Arsa', label: 'Ticari İmarlı Arsa' },
      { value: 'Sanayi Imarli Arsa', label: 'Sanayi İmarlı Arsa' },
      { value: 'Turizm Imarli Arsa', label: 'Turizm İmarlı Arsa' },
      { value: 'Tarla', label: 'Tarla' },
      { value: 'Bag', label: 'Bağ' },
      { value: 'Bahce', label: 'Bahçe' },
      { value: 'Zeytinlik', label: 'Zeytinlik' },
      { value: 'Sera', label: 'Sera' },
    ],
  },
  {
    key: 'Turistik',
    label: 'Turistik Tesis',
    types: [
      { value: 'Otel', label: 'Otel' },
      { value: 'Apart Otel', label: 'Apart Otel' },
      { value: 'Pansiyon', label: 'Pansiyon' },
      { value: 'Tatil Koyu', label: 'Tatil Köyü' },
    ],
  },
  { key: 'Devremulk', label: 'Devremülk', types: [{ value: 'Devremulk', label: 'Devremülk' }] },
]

/** Lower-case, accent-free key so "Dükkan", "Dukkan" and "dükkân" compare equal. */
export function plainText(value: string | null | undefined): string {
  return String(value ?? '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const TYPE_INDEX = new Map<string, { category: CategoryKey; type: TypeOption }>()
for (const category of PROPERTY_CATEGORIES)
  for (const type of category.types) {
    TYPE_INDEX.set(plainText(type.value), { category: category.key, type })
    TYPE_INDEX.set(plainText(type.label), { category: category.key, type })
  }
// Names used by older records, customer offers and customer requests.
const ALIASES: Record<string, string> = {
  'mustakil ev': 'Mustakil Ev',
  dubleks: 'Dublex',
  tripleks: 'Triplex',
  'cati kati': 'Penthouse',
  'bahce kati': 'Bahceli Ev',
  'is yeri': 'Is Yeri',
  isyeri: 'Is Yeri',
  bina: 'Komple Bina',
  buro: 'Ofis',
  ofis: 'Ofis',
  restoran: 'Restoran Kafe',
  kafe: 'Restoran Kafe',
}
const CATEGORY_ALIASES: Record<string, CategoryKey> = {
  konut: 'Konut',
  ticari: 'Ticari',
  'is yeri': 'Ticari',
  arsa: 'Arsa',
  'arsa tarla': 'Arsa',
  turistik: 'Turistik',
  'turistik tesis': 'Turistik',
  devremulk: 'Devremulk',
}

function lookup(value: string | null | undefined) {
  const key = plainText(value)
  if (!key) return null
  return TYPE_INDEX.get(key) ?? (ALIASES[key] ? (TYPE_INDEX.get(plainText(ALIASES[key])) ?? null) : null)
}

/** Main category of a subtype ("Villa" → Konut) or of a category name ("Ticari" → Ticari). */
export function categoryOf(value: string | null | undefined): CategoryKey | null {
  const key = plainText(value)
  // A bare "Arsa" or "Devremülk" is both a category and a subtype; the category wins.
  return CATEGORY_ALIASES[key] ?? lookup(value)?.category ?? null
}

/** Stored value for any known spelling; unknown values are returned unchanged. */
export function canonicalPropertyType(value: string | null | undefined): string {
  return lookup(value)?.type.value ?? String(value ?? '').trim()
}

export function propertyTypeLabel(value: string | null | undefined): string {
  return lookup(value)?.type.label ?? String(value ?? '').trim()
}

export function categoryLabel(key: CategoryKey | null): string {
  return PROPERTY_CATEGORIES.find((c) => c.key === key)?.label ?? ''
}

/** Every stored spelling that belongs to a category, for database filters. */
export function typeValuesOfCategory(key: CategoryKey): string[] {
  const types = PROPERTY_CATEGORIES.find((c) => c.key === key)?.types ?? []
  const values = new Set<string>()
  for (const t of types) {
    values.add(t.value)
    values.add(t.label)
  }
  for (const [alias, target] of Object.entries(ALIASES)) if (types.some((t) => t.value === target)) values.add(alias)
  if (key === 'Ticari') for (const legacy of ['İş yeri', 'Dükkan', 'Bina', 'Mağaza']) values.add(legacy)
  if (key === 'Konut') values.add('Müstakil ev')
  return [...values]
}

// --- Listing kind (satılık / kiralık) ---------------------------------------------------

export const LISTING_KINDS = [
  { value: 'Satilik', label: 'Satılık' },
  { value: 'Kiralik', label: 'Kiralık' },
  { value: 'Gunluk Kiralik', label: 'Günlük Kiralık' },
  { value: 'Devren', label: 'Devren' },
  { value: 'Diger', label: 'Diğer' },
] as const

/** Older rows hold "Sale" / "Rent"; everything is written as "Satilik" / "Kiralik" from now on. */
export function canonicalListingKind(value: string | null | undefined): string {
  const key = plainText(value)
  if (!key || key === 'sale' || key === 'satilik') return 'Satilik'
  if (key === 'rent' || key === 'kiralik') return 'Kiralik'
  if (key === 'gunluk kiralik') return 'Gunluk Kiralik'
  if (key === 'devren') return 'Devren'
  if (key === 'diger') return 'Diger'
  return String(value).trim()
}

export function listingKindLabel(value: string | null | undefined): string {
  const canonical = canonicalListingKind(value)
  return LISTING_KINDS.find((k) => k.value === canonical)?.label ?? canonical
}

/** Stored spellings of one listing kind, for database filters. */
export function listingKindValues(kind: string): string[] {
  const canonical = canonicalListingKind(kind)
  if (canonical === 'Satilik') return ['Satilik', 'Sale', 'Satılık']
  if (canonical === 'Kiralik') return ['Kiralik', 'Rent', 'Kiralık']
  if (canonical === 'Gunluk Kiralik') return ['Gunluk Kiralik', 'Günlük Kiralık']
  return [canonical]
}

// --- Rooms ------------------------------------------------------------------------------

export const ROOM_OPTIONS = [
  'Stüdyo (1+0)',
  '1+1',
  '1.5+1',
  '2+0',
  '2+1',
  '2.5+1',
  '2+2',
  '3+1',
  '3.5+1',
  '3+2',
  '4+1',
  '4+2',
  '5+1',
  '5+2',
  '6+1',
  '6+2',
  '7+1',
  '7+2',
  '8+ oda',
] as const

/** "3+1" → 3 rooms; "Stüdyo (1+0)" → 1. */
export function roomCount(rooms: string | null | undefined): number | null {
  const text = String(rooms ?? '')
  const m = text.match(/(\d+)(?:[.,]\d+)?\s*\+\s*(\d+)/)
  if (m) return Math.max(1, Number(m[1]))
  const n = Number(text.replace(/[^\d]/g, ''))
  return Number.isFinite(n) && n > 0 ? n : /stüdyo|studio/i.test(text) ? 1 : null
}

// --- Feature lists ----------------------------------------------------------------------

export const FACADES = ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'] as const

export const VIEWS = ['Deniz', 'Doğa', 'Şehir', 'Dağ', 'Göl', 'Nehir', 'Havuz', 'Park / Yeşil Alan', 'Boğaz'] as const

export const HEATING_TYPES = [
  'Doğalgaz (Kombi)',
  'Merkezi (Doğalgaz)',
  'Merkezi (Pay Ölçer)',
  'Yerden Isıtma',
  'Klima',
  'Isı Pompası',
  'Soba',
  'Kat Kaloriferi',
  'Elektrikli Radyatör',
  'Güneş Enerjisi',
  'Jeotermal',
  'Yok',
] as const

export const INTERIOR_FEATURES = [
  'ADSL',
  'Fiber İnternet',
  'Akıllı Ev',
  'Alarm',
  'Görüntülü Diafon',
  'Çelik Kapı',
  'Ebeveyn Banyosu',
  'Duşakabin',
  'Jakuzi',
  'Türk Hamamı',
  'Sauna',
  'Şömine',
  'Giyinme Odası',
  'Gömme Dolap',
  'Kiler',
  'Çamaşır Odası',
  'Ankastre Fırın',
  'Ankastre Set',
  'Beyaz Eşya',
  'Klima',
  'Yerden Isıtma',
  'Doğalgaz',
  'Isıcam',
  'Panjur',
  'Balkon',
  'Isıtmalı Balkon',
  'Teras',
  'Veranda',
  'Kış Bahçesi',
] as const

export const EXTERIOR_FEATURES = [
  '24 Saat Güvenlik',
  'Kamera Sistemi',
  'Kapıcı / Görevli',
  'Asansör',
  'Isı Yalıtımı',
  'Ses Yalıtımı',
  'Deprem Yönetmeliğine Uygun',
  'Yangın Merdiveni',
  'Jeneratör',
  'Hidrofor',
  'Su Deposu',
  'Güneş Paneli',
  'Isı Pompası',
  'Elektrikli Araç Şarj Ünitesi',
  'Açık Otopark',
  'Kapalı Otopark',
  'Kapalı Garaj',
  'Misafir Otoparkı',
  'Açık Havuz',
  'Kapalı Havuz',
  'Müstakil Havuz',
  'Bahçe',
  'Kamelya',
  'Barbekü Alanı',
  'Çocuk Parkı',
  'Spor Salonu',
  'Tenis Kortu',
  'Basketbol Sahası',
  'Yürüyüş Parkuru',
] as const

export const ACCESSIBILITY_FEATURES = ['Araç Park Yeri', 'Uygun Asansör', 'Rampa', 'Geniş Koridor', 'Engelliye Uygun Banyo'] as const

export const NEIGHBORHOOD_FEATURES = [
  'AVM',
  'Hastane',
  'Sağlık Ocağı',
  'Okul',
  'Üniversite',
  'Market',
  'Eczane',
  'Cami',
  'Park',
  'Metro',
  'Tramvay',
  'Otobüs Durağı',
  'Denize Yakın',
  'Havalimanına Yakın',
  'Şehir Merkezi',
] as const

/** Features offered as search filters (the ones people actually ask for). */
export const FILTER_FEATURES: Array<{ label: string; group: 'featuresInterior' | 'featuresExterior' }> = [
  { label: 'Açık Havuz', group: 'featuresExterior' },
  { label: 'Kapalı Otopark', group: 'featuresExterior' },
  { label: 'Asansör', group: 'featuresExterior' },
  { label: '24 Saat Güvenlik', group: 'featuresExterior' },
  { label: 'Elektrikli Araç Şarj Ünitesi', group: 'featuresExterior' },
  { label: 'Güneş Paneli', group: 'featuresExterior' },
  { label: 'Çocuk Parkı', group: 'featuresExterior' },
  { label: 'Kamelya', group: 'featuresExterior' },
  { label: 'Bahçe', group: 'featuresExterior' },
  { label: 'Jakuzi', group: 'featuresInterior' },
  { label: 'Türk Hamamı', group: 'featuresInterior' },
  { label: 'Kış Bahçesi', group: 'featuresInterior' },
  { label: 'Teras', group: 'featuresInterior' },
  { label: 'Ebeveyn Banyosu', group: 'featuresInterior' },
]

// --- Land ------------------------------------------------------------------------------

export const ZONING_STATUSES = [
  'Konut',
  'Ticari',
  'Konut + Ticari',
  'Sanayi',
  'Turizm',
  'Tarım (Tarla)',
  'Bağ / Bahçe',
  'Zeytinlik',
  'Sit Alanı',
  'Depolama',
  'Eğitim / Sağlık',
  'İmarsız',
  'Belirtilmemiş',
] as const

export const LAND_DEED_STATUSES = ['Müstakil Parsel', 'Hisseli Tapu', 'Tahsis', 'Zilliyet', 'Kooperatif Hisseli', 'Bilinmiyor'] as const
