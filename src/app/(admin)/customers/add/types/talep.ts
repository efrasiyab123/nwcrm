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
  ekCephe: 'güney, batı',
  isitma: 'yerden / kombi',
  ozelKriterler: 'jeneratör, deprem izolatörü',
  aciklama: '',
})

export type TimelineEntry = {
  id: string
  time: string // "14:00"
  text: string // "Aradık" / "Verdik: ..."
  date?: string // gg.aa.yyyy veya YYYY-MM-DD - olay tarihi (opsiyonel)
  createdAt: number // otomatik oluşturulma zamanı
}
