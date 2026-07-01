import type PDFKit from 'pdfkit'
import { ensurePdfkitAfmAssets } from '@/lib/pdfkit-afm'
import { prepareImageForPdf } from '@/lib/spk-pdf-images'
import { BRAND, PDF_COMPANY_NAME, resolvePdfLogo } from '@/lib/spk-pdf-brand'
import { FONT_BOLD, FONT_REGULAR, registerPdfFonts, resolveFontPaths } from '@/lib/spk-pdf-fonts'
import {
  CONTENT_TOP,
  CONTENT_W,
  drawPageFooters,
  drawPageHeaders,
  FOOTER_HEIGHT,
  MARGIN_L,
  MARGIN_R,
  PAGE_BOTTOM,
  PAGE_W,
} from '@/lib/spk-pdf-tables'
import { prisma } from '@/lib/db'
import { adaParselLabel, type ValuationSummaryRow } from '@/lib/private-valuation-summary-format'

const ROW_H = 62
const THUMB_W = 64
const THUMB_H = 48
const COL_GAP = 5
const COL_TITLE = 132
const COL_ADA = 72
const COL_PRICE = 102

function fmtTableAmount(n: number | null): string {
  if (n == null || Number.isNaN(n)) return '—'
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n)} TL`
}

async function loadCoverThumb(documentId: string | null): Promise<Buffer | null> {
  if (!documentId) return null
  const doc = await prisma.privateValuationDocument.findUnique({
    where: { id: documentId },
    select: { filePath: true, mimeType: true },
  })
  if (!doc) return null
  try {
    return await prepareImageForPdf(doc.filePath, doc.mimeType, 'COVER_PHOTO')
  } catch {
    return null
  }
}

function drawSummaryTableHeader(doc: PDFKit.PDFDocument) {
  const cols = [
    { label: 'Görsel', w: THUMB_W },
    { label: 'Taşınmaz', w: COL_TITLE },
    { label: 'Ada / Parsel', w: COL_ADA },
    { label: 'Piyasa Değeri', w: COL_PRICE },
    { label: 'Acil Satış', w: COL_PRICE },
  ]
  let x = MARGIN_L
  const y = doc.y
  doc.rect(MARGIN_L, y, CONTENT_W, 22).fill(BRAND.navy)
  doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.white)
  for (const col of cols) {
    doc.text(col.label, x + 3, y + 7, { width: col.w - 6, lineBreak: false })
    x += col.w + COL_GAP
  }
  doc.y = y + 24
}

function ensureRowSpace(doc: PDFKit.PDFDocument) {
  if (doc.y + ROW_H > PAGE_BOTTOM) {
    doc.addPage({ size: 'A4', margins: { top: CONTENT_TOP, bottom: FOOTER_HEIGHT, left: MARGIN_L, right: MARGIN_R } })
    doc.x = MARGIN_L
    doc.y = CONTENT_TOP
    drawSummaryTableHeader(doc)
  }
}

function drawSummaryRow(doc: PDFKit.PDFDocument, row: ValuationSummaryRow, index: number, thumb: Buffer | null) {
  ensureRowSpace(doc)
  const y = doc.y
  const bg = index % 2 === 0 ? '#f8fafc' : BRAND.white
  doc.rect(MARGIN_L, y, CONTENT_W, ROW_H).fill(bg)

  let x = MARGIN_L + 3
  const thumbY = y + (ROW_H - THUMB_H) / 2
  doc.rect(x, thumbY, THUMB_W, THUMB_H).strokeColor(BRAND.border).lineWidth(0.5).stroke()
  if (thumb) {
    try {
      doc.image(thumb, x + 2, thumbY + 2, { fit: [THUMB_W - 4, THUMB_H - 4], align: 'center', valign: 'center' })
    } catch {
      doc.font(FONT_REGULAR).fontSize(7).fillColor(BRAND.textMuted)
      doc.text('—', x, thumbY + 18, { width: THUMB_W, align: 'center' })
    }
  } else {
    doc.font(FONT_REGULAR).fontSize(7).fillColor(BRAND.textMuted)
    doc.text('—', x, thumbY + 18, { width: THUMB_W, align: 'center' })
  }
  x += THUMB_W + COL_GAP

  const title = row.unitLabel ? `${row.title} (${row.unitLabel})` : row.title
  doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.text)
  doc.text(title, x, y + 10, { width: COL_TITLE, height: ROW_H - 14, ellipsis: true })
  x += COL_TITLE + COL_GAP

  doc.font(FONT_REGULAR).fontSize(8).fillColor(BRAND.text)
  doc.text(adaParselLabel(row.blockNo, row.parcelNo), x, y + 20, { width: COL_ADA })
  x += COL_ADA + COL_GAP

  doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.navy)
  doc.text(fmtTableAmount(row.marketTotal), x, y + 20, { width: COL_PRICE })
  x += COL_PRICE + COL_GAP

  doc.font(FONT_BOLD).fontSize(8).fillColor('#b45309')
  doc.text(fmtTableAmount(row.urgentTotal), x, y + 20, { width: COL_PRICE })

  doc.y = y + ROW_H + 2
}

export async function generateValuationSummaryPdf(
  rows: ValuationSummaryRow[],
  opts?: { customerLabel?: string | null; title?: string }
): Promise<Buffer> {
  await ensurePdfkitAfmAssets()
  const PDFDocument = (await import('pdfkit')).default
  const fonts = resolveFontPaths()
  const thumbs = await Promise.all(rows.map((r) => loadCoverThumb(r.coverPhotoDocumentId)))
  const reportDate = new Date().toLocaleDateString('tr-TR')

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: CONTENT_TOP, bottom: FOOTER_HEIGHT, left: MARGIN_L, right: MARGIN_R },
      bufferPages: true,
      autoFirstPage: true,
      font: fonts.regular,
    })
    const chunks: Buffer[] = []
    doc.on('data', (c) => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    registerPdfFonts(doc, fonts)
    doc.x = MARGIN_L
    doc.y = CONTENT_TOP

    const logo = resolvePdfLogo()
    if (logo) {
      try {
        doc.image(logo, (PAGE_W - 120) / 2, doc.y, { fit: [120, 40], align: 'center' })
        doc.y += 48
      } catch {
        /* skip */
      }
    }

    doc.font(FONT_BOLD).fontSize(16).fillColor(BRAND.navy)
    doc.text(opts?.title || 'DEĞERLEME ÖZET TABLOSU', MARGIN_L, doc.y, { width: CONTENT_W, align: 'center' })
    doc.y += 22

    if (opts?.customerLabel?.trim()) {
      doc.font(FONT_REGULAR).fontSize(10).fillColor(BRAND.textMuted)
      doc.text(`Müşteri: ${opts.customerLabel.trim()}`, MARGIN_L, doc.y, { width: CONTENT_W, align: 'center' })
      doc.y += 16
    }

    doc.font(FONT_REGULAR).fontSize(9).fillColor(BRAND.textMuted)
    doc.text(`${rows.length} taşınmaz · ${reportDate}`, MARGIN_L, doc.y, { width: CONTENT_W, align: 'center' })
    doc.y += 20

    drawSummaryTableHeader(doc)
    for (let i = 0; i < rows.length; i++) {
      drawSummaryRow(doc, rows[i], i, thumbs[i])
    }

    drawPageHeaders(doc, reportDate, [0], fonts)
    drawPageFooters(doc, fonts)
    doc.end()
  })
}
