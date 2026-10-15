// Report date ranges in Istanbul time, kept free of database imports so they can be unit tested.

const TZ_OFFSET = '+03:00' // Türkiye has no daylight saving time.
const DAY = 86400000

const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00${TZ_OFFSET}`)
const ymdIstanbul = (d: Date) => new Date(d.getTime() + 3 * 3600000).toISOString().slice(0, 10)

export const PERIODS = { 'bu-hafta': 'Bu hafta', 'gecen-hafta': 'Geçen hafta', 'bu-ay': 'Bu ay', 'gecen-ay': 'Geçen ay', ozel: 'Tarih seç' } as const
export type Period = keyof typeof PERIODS

/** Resolves a preset or custom range to [from, to) instants in Istanbul time. */
export function resolvePeriod(period: string | undefined, fromYmd?: string, toYmd?: string, now = new Date()) {
  const today = ymdIstanbul(now)
  const todayStart = dayStart(today)
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7 // Monday = 0
  const monthStart = dayStart(`${today.slice(0, 8)}01`)
  const valid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(dayStart(v).getTime()) ? v : undefined)
  switch (period) {
    case 'gecen-hafta': {
      const start = new Date(todayStart.getTime() - (weekday + 7) * DAY)
      return { period: 'gecen-hafta' as Period, from: start, to: new Date(start.getTime() + 7 * DAY) }
    }
    case 'bu-ay':
      return { period: 'bu-ay' as Period, from: monthStart, to: new Date(todayStart.getTime() + DAY) }
    case 'gecen-ay': {
      const prev = new Date(monthStart.getTime() - DAY)
      return { period: 'gecen-ay' as Period, from: dayStart(`${ymdIstanbul(prev).slice(0, 8)}01`), to: monthStart }
    }
    case 'ozel': {
      const a = valid(fromYmd) || today
      const b = valid(toYmd) || today
      const [lo, hi] = a <= b ? [a, b] : [b, a]
      // At most one year, so a report stays printable.
      const from = dayStart(lo)
      const to = new Date(Math.min(dayStart(hi).getTime() + DAY, from.getTime() + 366 * DAY))
      return { period: 'ozel' as Period, from, to }
    }
    default:
      return { period: 'bu-hafta' as Period, from: new Date(todayStart.getTime() - weekday * DAY), to: new Date(todayStart.getTime() + DAY) }
  }
}

export const formatYmd = ymdIstanbul
