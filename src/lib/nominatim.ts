const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org'
const HEADERS = { 'Accept-Language': 'tr', 'User-Agent': 'LahomesPropertyApp/1.0' }

export type NominatimAddress = {
  display_name: string
  address?: {
    country?: string
    state?: string
    state_district?: string
    county?: string
    district?: string
    city_district?: string
    municipality?: string
    city?: string
    town?: string
    village?: string
    suburb?: string
    neighbourhood?: string
    road?: string
    postcode?: string
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<NominatimAddress | null> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'json',
    addressdetails: '1',
  })
  const res = await fetch(`${NOMINATIM_BASE}/reverse?${params}`, { headers: HEADERS })
  if (!res.ok) return null
  const data = await res.json()
  return data as NominatimAddress
}

export async function searchAddress(query: string, countryCode?: string): Promise<Array<{ lat: string; lon: string; display_name: string; address?: NominatimAddress['address'] }> | null> {
  if (!query.trim()) return null
  const params = new URLSearchParams({
    q: query.trim(),
    format: 'json',
    addressdetails: '1',
    limit: '5',
  })
  if (countryCode) params.set('countrycodes', countryCode)
  params.set('accept-language', 'tr')
  const res = await fetch(`${NOMINATIM_BASE}/search?${params}`, { headers: HEADERS })
  if (!res.ok) return null
  const data = await res.json()
  return Array.isArray(data) ? data : null
}

export function parseAddressToForm(addr: NominatimAddress): {
  address: string
  country?: string
  city?: string
  district?: string
  neighborhood?: string
} {
  const a = addr.address ?? {}
  // İl: state (Türkiye'de il), city/town/village yedek
  const city = a.state ?? a.city ?? a.town ?? a.village
  // İlçe: county, state_district, district, municipality (Nominatim farklı bölgelerde farklı anahtar kullanıyor)
  const district = a.county ?? a.city_district ?? a.district ?? a.state_district ?? a.municipality
  const neighborhood = a.suburb ?? a.neighbourhood
  return {
    address: addr.display_name ?? '',
    country: a.country,
    city: city ?? undefined,
    district: district ?? undefined,
    neighborhood: neighborhood ?? undefined,
  }
}
