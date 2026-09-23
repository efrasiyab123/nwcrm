import { prisma } from '@/lib/db'
import { mergeReportData } from '@/lib/spk-valuation-report'
import type { ValuationSummaryRow } from '@/lib/private-valuation-summary-format'

export type { ValuationSummaryRow } from '@/lib/private-valuation-summary-format'
export {
  formatTryAmount,
  adaParselLabel,
  sortValuationSummaryRows,
  calcValuationSummaryTotals,
  VALUATION_SUMMARY_SORT_OPTIONS,
  type ValuationSummarySort,
  type ValuationSummaryTotals,
} from '@/lib/private-valuation-summary-format'

export async function buildValuationSummaryRows(requestIds: string[]): Promise<ValuationSummaryRow[]> {
  if (requestIds.length === 0) return []

  const uniqueIds = [...new Set(requestIds.filter(Boolean))]
  const rows = await prisma.privateValuationRequest.findMany({
    where: { id: { in: uniqueIds } },
    select: {
      id: true,
      propertyLabel: true,
      unitLabel: true,
      reportData: true,
      documents: {
        where: { documentType: 'COVER_PHOTO' },
        orderBy: [{ sortOrder: 'asc' }, { uploadedAt: 'desc' }],
        take: 1,
        select: { id: true },
      },
    },
  })

  const byId = new Map(rows.map((r) => [r.id, r]))

  return uniqueIds
    .map((id): ValuationSummaryRow | null => {
      const row = byId.get(id)
      if (!row) return null
      const data = mergeReportData(row.reportData)
      const title =
        data.property.title?.trim() ||
        row.propertyLabel?.trim() ||
        data.summary.subjectDescription?.trim() ||
        '—'
      const blockNo = data.tapu.blockNo?.trim() || data.property.blockNo?.trim() || ''
      const parcelNo = data.tapu.parcelNo?.trim() || data.property.parcelNo?.trim() || ''
      return {
        id: row.id,
        title,
        blockNo,
        parcelNo,
        unitLabel: row.unitLabel,
        marketTotal: data.summary.marketValue.total,
        urgentTotal: data.summary.urgentSaleValue.total,
        coverPhotoDocumentId: row.documents[0]?.id ?? null,
      } satisfies ValuationSummaryRow
    })
    .filter((r): r is ValuationSummaryRow => r != null)
}
