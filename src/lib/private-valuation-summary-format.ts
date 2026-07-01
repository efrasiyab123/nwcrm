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
