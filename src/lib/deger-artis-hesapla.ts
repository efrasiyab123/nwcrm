/** Yıllık değer artışı istisna tutarı (parametre) */
export const ISTISNA_TUTARI = 2_500_000

/** Gelir vergisi dilimleri (TL yıllık matrah) */
export const GV_DILIMLERI = [
  { ustLimit: 110_000, oran: 0.15 },
  { ustLimit: 230_000, oran: 0.20 },
  { ustLimit: 580_000, oran: 0.27 },
  { ustLimit: 3_000_000, oran: 0.35 },
  { ustLimit: Infinity, oran: 0.40 },
]

function gelirVergisiHesapla(matrah: number, dilimler: { ustLimit: number; oran: number }[]): number {
  if (matrah <= 0) return 0
  let vergi = 0
  let kalan = matrah
  let oncekiLimit = 0
  for (const d of dilimler) {
    const dilimTutar = Math.min(kalan, d.ustLimit - oncekiLimit)
    if (dilimTutar <= 0) break
    vergi += dilimTutar * d.oran
    kalan -= dilimTutar
    oncekiLimit = d.ustLimit
    if (kalan <= 0) break
  }
  return Math.round(vergi * 100) / 100
}

export function besYilAsildi(alisTarihi: Date, satisTarihi: Date): boolean {
  const yilFark = satisTarihi.getFullYear() - alisTarihi.getFullYear()
  if (yilFark > 5) return true
  if (yilFark < 5) return false
  const ayFark = satisTarihi.getMonth() - alisTarihi.getMonth()
  if (ayFark > 0) return true
  if (ayFark < 0) return false
  return satisTarihi.getDate() >= alisTarihi.getDate()
}

export type DegerArtisInput = {
  alisTarihi: Date
  satisTarihi: Date
  alisBedeli: number
  tapuMasraflari: number
  digerGiderler: number
  satisBedeli: number
  satisMasraflari: number
  yiUfeAlis: number
  yiUfeSatis: number
}

export type DegerArtisSonuc = {
  vergiDurumu: 'VERGI_YOK' | 'VERGIYE_TABI'
  vergiDurumuAciklama: string
  besYilAsildi: boolean
  endeksOrani: number | null
  endekslenmisMaliyet: number | null
  toplamMaliyet: number | null
  satisNet: number | null
  brutKazanc: number | null
  istisnaTutari: number
  vergilendirilebilirTutar: number | null
  tahminiVergi: number
  istisnaParametre: number
  gvDilimleri: { ustLimit: number; oran: number }[]
}

export function degerArtisHesapla(input: DegerArtisInput): DegerArtisSonuc {
  const {
    alisTarihi,
    satisTarihi,
    alisBedeli,
    tapuMasraflari,
    digerGiderler,
    satisBedeli,
    satisMasraflari,
    yiUfeAlis,
    yiUfeSatis,
  } = input

  const besYilAsildiSonuc = besYilAsildi(alisTarihi, satisTarihi)

  if (besYilAsildiSonuc) {
    return {
      vergiDurumu: 'VERGI_YOK',
      vergiDurumuAciklama: '5 yıllık elde tutma süresi aşıldığı için değer artış kazancı vergiye tabi değildir.',
      besYilAsildi: true,
      endeksOrani: null,
      endekslenmisMaliyet: null,
      toplamMaliyet: null,
      satisNet: null,
      brutKazanc: null,
      istisnaTutari: ISTISNA_TUTARI,
      vergilendirilebilirTutar: null,
      tahminiVergi: 0,
      istisnaParametre: ISTISNA_TUTARI,
      gvDilimleri: GV_DILIMLERI,
    }
  }

  const endeksOrani = yiUfeAlis > 0 ? yiUfeSatis / yiUfeAlis : 1
  const endekslenmisAlisBedeli = alisBedeli * endeksOrani
  const toplamMaliyet = endekslenmisAlisBedeli + tapuMasraflari + digerGiderler
  const satisNet = satisBedeli - satisMasraflari
  const brutKazanc = satisNet - toplamMaliyet
  const vergilendirilebilirTutar = Math.max(0, brutKazanc - ISTISNA_TUTARI)
  const tahminiVergi = gelirVergisiHesapla(vergilendirilebilirTutar, GV_DILIMLERI)

  return {
    vergiDurumu: 'VERGIYE_TABI',
    vergiDurumuAciklama: '5 yıllık elde tutma süresi aşılmadığı için değer artış kazancı vergiye tabidir.',
    besYilAsildi: false,
    endeksOrani,
    endekslenmisMaliyet: Math.round(endekslenmisAlisBedeli * 100) / 100,
    toplamMaliyet: Math.round(toplamMaliyet * 100) / 100,
    satisNet: Math.round(satisNet * 100) / 100,
    brutKazanc: Math.round(brutKazanc * 100) / 100,
    istisnaTutari: ISTISNA_TUTARI,
    vergilendirilebilirTutar: Math.round(vergilendirilebilirTutar * 100) / 100,
    tahminiVergi: Math.round(tahminiVergi * 100) / 100,
    istisnaParametre: ISTISNA_TUTARI,
    gvDilimleri: GV_DILIMLERI,
  }
}
