export type TalepLike = {
  id?: string
  durum?: string
  kategori?: string
  islemTipi?: string
  paraBirimi?: string
  butceMin?: string
  butceMax?: string
  minM2?: string
  maxM2?: string
  odaMin?: string
  odaMax?: string
  banyoMin?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  aciliyet?: string
  lat?: number | null
  lng?: number | null
  radiusKm?: number
  aciklama?: string
}

export type PropertyLike = {
  id: string
  latitude?: number | null
  longitude?: number | null
  type: string
  propertyType: string
  status: string
  city: string | null
  district: string | null
  neighborhood: string | null
  price: number | null
  currency: string
  sqftGross: number | null
  bedrooms: number | null
  bathrooms: number | null
}

export type ScorePart = {
  key: string
  label: string
  score: number
  matched: boolean
  reason?: string
}

export type ScoreResult = {
  score: number
  parts: ScorePart[]
}
