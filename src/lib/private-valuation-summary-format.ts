export function formatTryAmount(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(n)
}

export function adaParselLabel(blockNo: string, parcelNo: string): string {
  const parts: string[] = []
  if (blockNo?.trim()) parts.push(`${blockNo.trim()} Ada`)
  if (parcelNo?.trim()) parts.push(`${parcelNo.trim()} Parsel`)
  return parts.length > 0 ? parts.join(' / ') : '—'
}

export type ValuationSummaryRow = {
  id: string
  title: string
  blockNo: string
  parcelNo: string
  unitLabel: string | null
  marketTotal: number | null
  urgentTotal: number | null
  coverPhotoDocumentId: string | null
}

export type ValuationSummarySort =
  | 'selection'
  | 'market_desc'
  | 'market_asc'
  | 'title'
  | 'ada_parsel'

export const VALUATION_SUMMARY_SORT_OPTIONS: { value: ValuationSummarySort; label: string }[] = [
  { value: 'market_desc', label: 'Piyasa değeri (yüksek → düşük)' },
  { value: 'market_asc', label: 'Piyasa değeri (düşük → yüksek)' },
  { value: 'ada_parsel', label: 'Ada / Parsel' },
  { value: 'title', label: 'Taşınmaz adı (A → Z)' },
  { value: 'selection', label: 'Seçim sırası' },
]

function compareNullableNumber(a: number | null, b: number | null, dir: 'asc' | 'desc'): number {
  const av = a ?? (dir === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY)
  const bv = b ?? (dir === 'asc' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY)
  if (av === bv) return 0
  return dir === 'asc' ? av - bv : bv - av
}

/** Özet satırlarını sırala; selection için id sırası korunur */
export function sortValuationSummaryRows(
  rows: ValuationSummaryRow[],
  sort: ValuationSummarySort,
  selectionOrder?: string[]
): ValuationSummaryRow[] {
  const list = [...rows]
  switch (sort) {
    case 'market_desc':
      return list.sort((a, b) => compareNullableNumber(a.marketTotal, b.marketTotal, 'desc') || a.title.localeCompare(b.title, 'tr'))
    case 'market_asc':
      return list.sort((a, b) => compareNullableNumber(a.marketTotal, b.marketTotal, 'asc') || a.title.localeCompare(b.title, 'tr'))
    case 'title':
      return list.sort((a, b) => a.title.localeCompare(b.title, 'tr'))
    case 'ada_parsel':
      return list.sort(
        (a, b) =>
          a.blockNo.localeCompare(b.blockNo, 'tr', { numeric: true }) ||
          a.parcelNo.localeCompare(b.parcelNo, 'tr', { numeric: true }) ||
          a.title.localeCompare(b.title, 'tr')
      )
    case 'selection':
    default: {
      if (!selectionOrder?.length) return list
      const rank = new Map(selectionOrder.map((id, i) => [id, i]))
      return list.sort((a, b) => (rank.get(a.id) ?? 9999) - (rank.get(b.id) ?? 9999))
    }
  }
}

export type ValuationSummaryTotals = {
  marketTotal: number
  urgentTotal: number
  marketCount: number
  urgentCount: number
}

export function calcValuationSummaryTotals(rows: ValuationSummaryRow[]): ValuationSummaryTotals {
  let marketTotal = 0
  let urgentTotal = 0
  let marketCount = 0
  let urgentCount = 0
  for (const row of rows) {
    if (row.marketTotal != null && !Number.isNaN(row.marketTotal)) {
      marketTotal += row.marketTotal
      marketCount++
    }
    if (row.urgentTotal != null && !Number.isNaN(row.urgentTotal)) {
      urgentTotal += row.urgentTotal
      urgentCount++
    }
  }
  return { marketTotal, urgentTotal, marketCount, urgentCount }
}
