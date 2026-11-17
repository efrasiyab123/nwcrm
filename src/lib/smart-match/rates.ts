import { getLatestRateBefore } from '@/lib/fx'
import type { FxRates } from './types'

/** Latest stored TRY rates, so a TRY budget can be compared with a USD or EUR listing. */
export async function loadMatchRates(): Promise<FxRates> {
  const rates: FxRates = { TRY: 1 }
  const today = new Date()
  for (const currency of ['USD', 'EUR', 'GBP']) {
    const row = await getLatestRateBefore(currency, 'TRY', today).catch(() => null)
    if (row && row.rate > 0) rates[currency] = row.rate
  }
  return rates
}
