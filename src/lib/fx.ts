/**
 * FX Engine: TCMB/ECB kur çekme, cache, fallback.
 * getRateForDate: önce DB, yoksa on-demand fetch, yoksa en yakın önceki iş günü.
 */

import { prisma } from '@/lib/db'

const BASE_CURRENCIES = ['USD', 'EUR'] as const
const QUOTE = 'TRY'

export type FxSource = 'TCMB' | 'ECB' | 'MANUAL'

/** Tarih için iş günü (hafta sonu ise önceki cuma) */
function toBusinessDay(d: Date): Date {
  const day = d.getDay()
  if (day === 0) {
    const prev = new Date(d)
    prev.setDate(prev.getDate() - 2)
    return prev
  }
  if (day === 6) {
    const prev = new Date(d)
    prev.setDate(prev.getDate() - 1)
    return prev
  }
  return d
}

function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** DB'de bir tarih için kur var mı */
export async function getRateFromDb(
  baseCurrency: string,
  quoteCurrency: string,
  date: Date,
  source?: FxSource
): Promise<number | null> {
  const d = dateKey(date)
  const where: { date: Date; baseCurrency: string; quoteCurrency: string; source?: string } = {
    date: new Date(d + 'T00:00:00.000Z'),
    baseCurrency,
    quoteCurrency,
  }
  if (source) where.source = source
  const row = await prisma.fxRate.findFirst({
    where,
    orderBy: { fetchedAt: 'desc' },
  })
  return row ? Number(row.rate) : null
}

/** En yakın önceki tarihte (bu tarih dahil) kuru bul */
export async function getLatestRateBefore(
  baseCurrency: string,
  quoteCurrency: string,
  date: Date
): Promise<{ rate: number; date: string; source: string } | null> {
  const d = dateKey(date)
  const row = await prisma.fxRate.findFirst({
    where: {
      baseCurrency,
      quoteCurrency,
      date: { lte: new Date(d + 'T23:59:59.999Z') },
    },
    orderBy: { date: 'desc' },
  })
  return row ? { rate: Number(row.rate), date: dateKey(row.date), source: row.source } : null
}

/** Raporlarda kullan: bu tarih için kur (DB → fallback önceki gün). preferredSource: AUTO = herhangi kaynak, TCMB/ECB = o kaynak. */
export async function getRateForDate(
  baseCurrency: string,
  quoteCurrency: string,
  date: Date,
  preferredSource: FxSource | 'AUTO' = 'TCMB'
): Promise<{ rate: number; date: string; source: string; fromCache: boolean; usedStaleFallback?: boolean } | null> {
  const d = toBusinessDay(date)
  const sourceFilter = preferredSource === 'AUTO' ? undefined : (preferredSource as FxSource)
  const rate = await getRateFromDb(baseCurrency, quoteCurrency, d, sourceFilter)
  if (rate != null) return { rate, date: dateKey(d), source: sourceFilter ?? 'TCMB', fromCache: true }
  const prev = await getLatestRateBefore(baseCurrency, quoteCurrency, d)
  if (prev) return { rate: prev.rate, date: prev.date, source: prev.source, fromCache: true, usedStaleFallback: true }
  return null
}

/** ECB EUR kurları (XML). TRY varsa EUR/TRY döner. Fallback için. */
export async function fetchECBDay(): Promise<{ EUR?: number }> {
  try {
    const res = await fetch('https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml', { next: { revalidate: 0 } })
    if (!res.ok) return {}
    const text = await res.text()
    const tryMatch = text.match(/currency=["']TRY["'][^>]*rate=["']([^"']+)["']|rate=["']([^"']+)["'][^>]*currency=["']TRY["']/)
    const rateStr = tryMatch ? (tryMatch[1] || tryMatch[2]) : null
    if (rateStr) return { EUR: parseFloat(rateStr) }
    return {}
  } catch {
    return {}
  }
}

/** TCMB bugünkü kurlar (XML). Sunucudan erişim engelli olabilir. */
export async function fetchTCMBDay(date: Date): Promise<{ USD?: number; EUR?: number }> {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  const isToday = dateKey(date) === dateKey(new Date())
  const url = isToday
    ? 'https://www.tcmb.gov.tr/kurlar/today.xml'
    : `https://www.tcmb.gov.tr/kurlar/${y}${m}/${d}${m}${y}.xml`
  try {
    const res = await fetch(url, { headers: { 'Accept': 'application/xml' }, next: { revalidate: 0 } })
    if (!res.ok) return {}
    const text = await res.text()
    const usd = text.match(/Kod="USD"[^>]*ForexBuying="([^"]+)"/)?.[1]
    const eur = text.match(/Kod="EUR"[^>]*ForexBuying="([^"]+)"/)?.[1]
    const out: { USD?: number; EUR?: number } = {}
    if (usd) out.USD = parseFloat(usd.replace(',', '.'))
    if (eur) out.EUR = parseFloat(eur.replace(',', '.'))
    return out
  } catch {
    return {}
  }
}

/** TCMB'dan çekip DB'ye yaz */
export async function fetchAndStoreTCMB(date: Date): Promise<{ stored: number; errors: string[] }> {
  const rates = await fetchTCMBDay(date)
  const d = new Date(dateKey(date) + 'T12:00:00.000Z')
  let stored = 0
  const errors: string[] = []
  for (const base of BASE_CURRENCIES) {
    const r = base === 'USD' ? rates.USD : rates.EUR
    if (r == null || r <= 0) {
      errors.push(`${base} TCMB rate missing or invalid`)
      continue
    }
    try {
      await prisma.fxRate.upsert({
        where: {
          date_baseCurrency_quoteCurrency_source: { date: d, baseCurrency: base, quoteCurrency: QUOTE, source: 'TCMB' },
        },
        create: { date: d, baseCurrency: base, quoteCurrency: QUOTE, rate: r, source: 'TCMB' },
        update: { rate: r, fetchedAt: new Date() },
      })
      stored++
    } catch (e) {
      errors.push(`${base}: ${String(e)}`)
    }
  }
  return { stored, errors }
}

/** Tarih aralığında eksik günleri (iş günü) doldur: önce TCMB dene, yoksa bir önceki günün kurunu kopyala */
export async function ensureRatesForRange(start: Date, end: Date): Promise<{ filled: number; missing: string[] }> {
  const missing: string[] = []
  let filled = 0
  let current = new Date(start)
  let lastUsd: number | null = null
  let lastEur: number | null = null
  const endTime = end.getTime()
  while (current.getTime() <= endTime) {
    const bus = toBusinessDay(current)
    const key = dateKey(bus)
    const existingUsd = await getRateFromDb('USD', QUOTE, bus)
    const existingEur = await getRateFromDb('EUR', QUOTE, bus)
    if (existingUsd != null) lastUsd = existingUsd
    if (existingEur != null) lastEur = existingEur
    if (existingUsd == null || existingEur == null) {
      const tcmb = await fetchTCMBDay(bus)
      let eurFallback = tcmb.EUR
      if (eurFallback == null) {
        const ecb = await fetchECBDay()
        eurFallback = ecb.EUR
      }
      const usd = existingUsd ?? tcmb.USD ?? lastUsd
      const eur = existingEur ?? eurFallback ?? lastEur
      const eurSource = tcmb.EUR != null ? 'TCMB' : (eurFallback != null ? 'ECB' : 'MANUAL')
      const d = new Date(key + 'T12:00:00.000Z')
      if (usd != null && existingUsd == null) {
        try {
          await prisma.fxRate.upsert({
            where: { date_baseCurrency_quoteCurrency_source: { date: d, baseCurrency: 'USD', quoteCurrency: QUOTE, source: 'TCMB' } },
            create: { date: d, baseCurrency: 'USD', quoteCurrency: QUOTE, rate: usd, source: lastUsd == null && tcmb.USD ? 'TCMB' : 'MANUAL' },
            update: { rate: usd, fetchedAt: new Date() },
          })
          filled++
        } catch (_) {}
      }
      if (eur != null && existingEur == null) {
        try {
          await prisma.fxRate.upsert({
            where: { date_baseCurrency_quoteCurrency_source: { date: d, baseCurrency: 'EUR', quoteCurrency: QUOTE, source: eurSource } },
            create: { date: d, baseCurrency: 'EUR', quoteCurrency: QUOTE, rate: eur, source: lastEur == null ? eurSource : 'MANUAL' },
            update: { rate: eur, fetchedAt: new Date() },
          })
          filled++
        } catch (_) {}
      }
      if ((existingUsd == null && usd == null) || (existingEur == null && eur == null)) missing.push(key)
    }
    current.setDate(current.getDate() + 1)
  }
  return { filled, missing }
}

/** İşlem tutarını view currency'e çevir. transaction: netAmount, currency, exchangeRate, netAmountTry */
export function toViewAmount(
  netAmount: number,
  currency: string,
  exchangeRate: number | null,
  netAmountTry: number | null,
  viewCurrency: 'ORIGINAL' | 'TRY' | 'USD' | 'EUR',
  usdRate: number | null,
  eurRate: number | null,
  rateDate: string
): { amount: number; currency: string } {
  const tryAmount = currency === 'TRY' ? netAmount : (netAmountTry ?? (exchangeRate ? netAmount * exchangeRate : netAmount))
  if (viewCurrency === 'ORIGINAL') return { amount: netAmount, currency }
  if (viewCurrency === 'TRY') return { amount: tryAmount, currency: 'TRY' }
  if (viewCurrency === 'USD' && usdRate != null && usdRate > 0) return { amount: tryAmount / usdRate, currency: 'USD' }
  if (viewCurrency === 'EUR' && eurRate != null && eurRate > 0) return { amount: tryAmount / eurRate, currency: 'EUR' }
  return { amount: tryAmount, currency: 'TRY' }
}
