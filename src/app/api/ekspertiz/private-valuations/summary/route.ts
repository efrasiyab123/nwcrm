import { NextRequest, NextResponse } from 'next/server'
import { buildValuationSummaryRows } from '@/lib/private-valuation-summary'

export const dynamic = 'force-dynamic'

const MAX_SUMMARY = 80

/** Seçili raporlar için özet satırları */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const ids = searchParams
      .get('ids')
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean) ?? []

    if (ids.length === 0) {
      return NextResponse.json({ error: 'Rapor seçiniz' }, { status: 400 })
    }
    if (ids.length > MAX_SUMMARY) {
      return NextResponse.json({ error: `En fazla ${MAX_SUMMARY} rapor seçilebilir` }, { status: 400 })
    }

    const rows = await buildValuationSummaryRows(ids)
    return NextResponse.json(rows)
  } catch (error) {
    console.error('Valuation summary error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
