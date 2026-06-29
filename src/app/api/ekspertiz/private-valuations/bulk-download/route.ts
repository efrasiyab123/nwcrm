import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import {
  bulkDownloadFilename,
  mergePdfBuffers,
  type BulkPdfEntry,
  uniqueBulkFileName,
  zipPdfEntries,
} from '@/lib/private-valuation-bulk-pdf'
import { buildPrivateValuationTextFilter } from '@/lib/private-valuation-query'
import { generateAndStorePrivateValuationPdf } from '@/lib/private-valuation-pdf-generate'

export const maxDuration = 300
export const dynamic = 'force-dynamic'

const MAX_BULK = 80

type BulkBody = {
  ids?: string[]
  mode?: 'merged' | 'zip'
  customerLabel?: string
  q?: string
  customerId?: string
}

function buildWhereFromFilters(body: BulkBody): Record<string, unknown> {
  const where: Record<string, unknown> = {}
  if (body.customerId) where.customerId = body.customerId
  const textFilter = buildPrivateValuationTextFilter(body.q)
  if (textFilter) Object.assign(where, textFilter)
  return where
}

async function resolveRequestIds(body: BulkBody): Promise<string[]> {
  let requestIds = Array.isArray(body.ids) ? [...new Set(body.ids.filter(Boolean))] : []
  if (requestIds.length > 0) return requestIds

  const where = buildWhereFromFilters(body)
  const rows = await prisma.privateValuationRequest.findMany({
    where,
    select: { id: true },
    orderBy: [{ propertyLabel: 'asc' }, { requestDate: 'desc' }],
  })
  return rows.map((r) => r.id)
}

/** Sırayla PDF üret, ardından birleşik veya zip olarak indir */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as BulkBody
    const mode = body.mode === 'zip' ? 'zip' : 'merged'
    const requestIds = await resolveRequestIds(body)

    if (requestIds.length === 0) {
      return NextResponse.json({ error: 'İndirilecek rapor bulunamadı' }, { status: 400 })
    }
    if (requestIds.length > MAX_BULK) {
      return NextResponse.json({ error: `En fazla ${MAX_BULK} rapor indirilebilir` }, { status: 400 })
    }

    const metaRows = await prisma.privateValuationRequest.findMany({
      where: { id: { in: requestIds } },
      select: { id: true, propertyLabel: true, reportNo: true, unitLabel: true },
    })
    const metaById = new Map(metaRows.map((r) => [r.id, r]))

    const entries: BulkPdfEntry[] = []
    const failed: { id: string; error: string }[] = []
    const usedNames = new Map<string, number>()

    for (const id of requestIds) {
      if (!metaById.has(id)) {
        failed.push({ id, error: 'Rapor bulunamadı' })
        continue
      }
      try {
        const generated = await generateAndStorePrivateValuationPdf(id)
        const meta = metaById.get(id)!
        const base =
          generated.originalFileName ||
          `${meta.propertyLabel || 'Rapor'}${meta.unitLabel ? ` - ${meta.unitLabel}` : ''}${meta.reportNo ? ` (${meta.reportNo})` : ''}.pdf`
        const fileName = uniqueBulkFileName(base, usedNames)
        entries.push({ requestId: id, fileName, buffer: generated.buffer })
      } catch (e) {
        failed.push({ id, error: e instanceof Error ? e.message : 'PDF üretilemedi' })
      }
    }

    if (entries.length === 0) {
      const first = failed[0]?.error ?? 'PDF üretilemedi'
      return NextResponse.json({ error: `Hiçbir PDF üretilemedi. ${first}` }, { status: 500 })
    }

    let outBuffer: Buffer
    let mimeType: string
    if (mode === 'zip') {
      outBuffer = await zipPdfEntries(entries)
      mimeType = 'application/zip'
    } else {
      outBuffer = await mergePdfBuffers(entries.map((e) => e.buffer))
      mimeType = 'application/pdf'
    }

    const filename = bulkDownloadFilename({
      mode,
      customerLabel: body.customerLabel,
      count: entries.length,
    })

    const headers = new Headers({
      'Content-Type': mimeType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
      'Content-Length': String(outBuffer.length),
      'X-Bulk-Pdf-Count': String(entries.length),
      'X-Bulk-Pdf-Generated': String(entries.length),
      'X-Bulk-Pdf-Failed': String(failed.length),
    })

    return new NextResponse(new Uint8Array(outBuffer), { headers })
  } catch (error) {
    console.error('Bulk PDF download error:', error)
    return NextResponse.json(
      { error: `Toplu indirme başarısız: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}` },
      { status: 500 }
    )
  }
}

/** Önizleme: listede kaç rapor var */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const idsParam = searchParams.get('ids')
    const q = searchParams.get('q')
    const customerId = searchParams.get('customerId')

    let requestIds: string[] = []
    if (idsParam) {
      requestIds = idsParam.split(',').map((s) => s.trim()).filter(Boolean)
    } else {
      const where = buildWhereFromFilters({ q: q ?? undefined, customerId: customerId ?? undefined })
      const rows = await prisma.privateValuationRequest.findMany({ where, select: { id: true } })
      requestIds = rows.map((r) => r.id)
    }

    return NextResponse.json({ total: requestIds.length })
  } catch (error) {
    console.error('Bulk PDF preview error:', error)
    return NextResponse.json({ error: 'Önizleme alınamadı' }, { status: 500 })
  }
}
