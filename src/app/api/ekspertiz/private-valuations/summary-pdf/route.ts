import { NextRequest, NextResponse } from 'next/server'
import { buildValuationSummaryRows } from '@/lib/private-valuation-summary'
import { generateValuationSummaryPdf } from '@/lib/spk-valuation-summary-pdf'
import {
  sortValuationSummaryRows,
  type ValuationSummarySort,
} from '@/lib/private-valuation-summary-format'

export const maxDuration = 120
export const dynamic = 'force-dynamic'

const MAX_SUMMARY = 80

function parseSort(v: unknown): ValuationSummarySort {
  const allowed: ValuationSummarySort[] = ['selection', 'market_desc', 'market_asc', 'title', 'ada_parsel']
  return typeof v === 'string' && (allowed as string[]).includes(v) ? (v as ValuationSummarySort) : 'market_desc'
}

/** Seçili raporlar için özet tablo PDF */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      ids?: string[]
      customerLabel?: string
      sortBy?: ValuationSummarySort
      showUrgent?: boolean
    }
    const ids = Array.isArray(body.ids) ? [...new Set(body.ids.filter(Boolean))] : []

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Rapor seçiniz' }, { status: 400 })
    }
    if (ids.length > MAX_SUMMARY) {
      return NextResponse.json({ error: `En fazla ${MAX_SUMMARY} rapor seçilebilir` }, { status: 400 })
    }

    const sortBy = parseSort(body.sortBy)
    const showUrgent = body.showUrgent === true
    const rows = sortValuationSummaryRows(await buildValuationSummaryRows(ids), sortBy, ids)
    if (rows.length === 0) {
      return NextResponse.json({ error: 'Özet için rapor bulunamadı' }, { status: 404 })
    }

    const buffer = await generateValuationSummaryPdf(rows, {
      customerLabel: body.customerLabel,
      showUrgent,
    })
    const stamp = new Date().toISOString().slice(0, 10)
    const filename = `Degerleme-Ozeti-${rows.length}-mulk-${stamp}.pdf`

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (error) {
    console.error('Valuation summary PDF error:', error)
    return NextResponse.json(
      { error: `Özet PDF oluşturulamadı: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}` },
      { status: 500 }
    )
  }
}
