import { normalizeCustomerSearch as normalize } from './customer-search'
import type { TalepLike, PropertyLike } from './smart-match/types'

const aliases: Record<string, string[]> = { satilik: ['sale', 'satilik'], kiralik: ['rent', 'kiralik'], ev: ['daire', 'apartment', 'konut', 'villa'], daire: ['daire', 'apartment', 'konut'], konut: ['daire', 'apartment', 'konut', 'villa'], arsa: ['arsa', 'land'], villa: ['villa'], dukkan: ['dukkan', 'shop', 'store'], tarla: ['tarla', 'field'] }
export function propertyMatches(row: Record<string, unknown>, query: string) {
  const words = normalize(query).replace(/['’](?:da|de|daki|deki)\b/g, '').match(/[a-z0-9]+(?:\+\d+)?/g) || []
  const filler = new Set(['bana', 'mevcut', 'aktif', 'olan', 'ilan', 'ilanlar', 'ilanlari', 'ilanlarin', 'goster', 'bul', 'listele', 'evler', 'hakkinda', 'bilgi', 'ver', 'da', 'de'])
  const terms = words.filter(w => !filler.has(w)).map(w => w.length > 7 ? w.replace(/(?:da|de)$/, '') : w)
  const text = normalize(['title', 'city', 'district', 'neighborhood', 'address', 'rooms'].map(key => row[key] || '').join(' '))
  return terms.every(w => {
    const field = ['satilik', 'kiralik'].includes(w) ? normalize(String(row.type || '')) : Object.hasOwn(aliases, w) ? normalize(String(row.propertyType || '')) : text
    const fieldWords: string[] = field.match(/[a-z0-9]+(?:\+\d+)?/g) || []
    return (aliases[w] || [w]).some(term => fieldWords.includes(term))
  })
}

export function requestAllowsProperty(request: TalepLike, property: PropertyLike) {
  for (const [wanted, actual] of [[request.sehir, property.city], [request.ilce, property.district], [request.mahalle, property.neighborhood]]) {
    if (wanted && normalize(wanted.trim()) !== normalize((actual || '').trim())) return false
  }
  if (request.islemTipi && !propertyMatches(property, request.islemTipi)) return false
  if (request.kategori && !propertyMatches(property, request.kategori)) return false
  if (request.paraBirimi && request.paraBirimi !== property.currency) return false
  const amount = (value: unknown) => {
    if (typeof value === 'number') return value
    if (typeof value !== 'string' || !value.trim()) return null
    const parsed = Number(value.replace(/\./g, '').replace(',', '.'))
    return Number.isFinite(parsed) ? parsed : null
  }
  const min = amount(request.butceMin), max = amount(request.butceMax)
  if ((min !== null || max !== null) && property.price == null) return false
  if (property.price != null && ((min !== null && property.price < min) || (max !== null && property.price > max))) return false
  return true
}
