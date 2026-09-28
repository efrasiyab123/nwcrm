export type TalepOzellik =
  | 'Site içi'
  | 'Akıllı ev'
  | 'Asansör'
  | 'Otopark'
  | 'Güvenlik'
  | 'Havuz'
  | 'Bahçe'

export type TalepItem = {
  id: string
  durum: string
  kategori: string
  islemTipi: string
  paraBirimi: string
  butceMin: string
  butceMax: string
  minM2: string
  maxM2: string
  odaMin: string
  odaMax: string
  banyoMin: string
  katMin: string
  katMax: string
  binaYasiMax: string
  ulke: string
  sehir: string
  ilce: string
  mahalle: string
  lat: number | null
  lng: number | null
  radiusKm: number
  adresAra: string
  semtBolge: string
  bolgeFiyati: string
  ozellikler: TalepOzellik[]
  manzara: string
  aciliyet: string
  hedefTarih: string
  ekCephe: string
  isitma: string
  ozelKriterler: string
  aciklama: string
}

export const defaultTalep = (id: string): TalepItem => ({
  id,
  durum: 'Aktif',
  kategori: 'Konut',
  islemTipi: 'Satılık',
  paraBirimi: 'TRY',
  butceMin: '',
  butceMax: '',
  minM2: '',
  maxM2: '',
  odaMin: '',
  odaMax: '',
  banyoMin: '',
  katMin: '',
  katMax: '',
  binaYasiMax: '',
  ulke: 'Türkiye',
  sehir: 'Konya',
  ilce: '',
  mahalle: '',
  lat: null,
  lng: null,
  radiusKm: 5,
  adresAra: '',
  semtBolge: '',
  bolgeFiyati: '',
  ozellikler: [],
  manzara: 'yok',
  aciliyet: 'normal',
  hedefTarih: '',
  ekCephe: '',
  isitma: '',
  ozelKriterler: '',
  aciklama: '',
})

export type TimelineEntry = {
  id: string
  time: string // "14:00"
  text: string // "Aradık" / "Verdik: ..."
  date?: string // gg.aa.yyyy veya YYYY-MM-DD - olay tarihi (opsiyonel)
  createdAt: number // otomatik oluşturulma zamanı
}

/** Older imports and assistant records may contain only a subset of form fields. */
export function normalizeTalep(value: Record<string, unknown>, fallbackId: string): TalepItem {
  const defaults = { ...defaultTalep(fallbackId), sehir: '' }
  const result: Record<string, unknown> = { ...value }
  for (const [key, fallback] of Object.entries(defaults)) {
    const current = value[key]
    result[key] = typeof fallback === 'string'
      ? current == null ? fallback : String(current)
      : current ?? fallback
  }
  result.ozellikler = Array.isArray(value.ozellikler) ? value.ozellikler.filter(v => typeof v === 'string') : []
  for (const key of ['lat', 'lng']) result[key] = value[key] != null && value[key] !== '' && Number.isFinite(Number(value[key])) ? Number(value[key]) : null
  result.radiusKm = Number(value.radiusKm) > 0 ? Math.min(100, Number(value.radiusKm)) : 5
  return result as TalepItem
}
