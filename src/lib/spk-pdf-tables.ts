import type PDFKit from 'pdfkit'
import { FONT_BOLD, FONT_REGULAR } from './spk-pdf-fonts'

export const PAGE_W = 595.28
export const PAGE_H = 841.89
export const MARGIN_L = 50
export const MARGIN_R = 50
export const HEADER_HEIGHT = 52
export const FOOTER_HEIGHT = 62
export const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R
export const CONTENT_TOP = HEADER_HEIGHT + 4
export const PAGE_BOTTOM = PAGE_H - FOOTER_HEIGHT
export const PDF_COMPANY_NAME = 'New World Emlak'

const HEADER_BG = '#d9d9d9'
const TABLE_HEADER_BG = '#e8e8e8'
const BORDER = '#b8b8b8'

export function beginPage(doc: PDFKit.PDFDocument) {
  doc.addPage()
  doc.x = MARGIN_L
  doc.y = CONTENT_TOP
}

export function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed > PAGE_BOTTOM) beginPage(doc)
}

export function drawSectionBar(doc: PDFKit.PDFDocument, title: string) {
  ensureSpace(doc, 30)
  const y = doc.y
  doc.save()
  doc.rect(MARGIN_L, y, CONTENT_W, 20).fill(HEADER_BG)
  doc.fillColor('#1a1a1a').font(FONT_BOLD).fontSize(10).text(title, MARGIN_L + 8, y + 5, { width: CONTENT_W - 16 })
  doc.restore()
  doc.x = MARGIN_L
  doc.y = y + 26
}

export function drawParagraph(doc: PDFKit.PDFDocument, text: string) {
  ensureSpace(doc, 24)
  doc.x = MARGIN_L
  doc.font(FONT_REGULAR).fontSize(9).fillColor('#222222')
  doc.text(text || '—', { width: CONTENT_W, align: 'justify', lineGap: 3 })
}

export function drawSubTitle(doc: PDFKit.PDFDocument, title: string) {
  ensureSpace(doc, 18)
  doc.x = MARGIN_L
  doc.font(FONT_BOLD).fontSize(9).fillColor('#222')
  doc.text(title, { width: CONTENT_W })
  doc.moveDown(0.2)
}

export function drawBulletList(doc: PDFKit.PDFDocument, items: string[]) {
  for (const item of items) {
    ensureSpace(doc, 14)
    doc.x = MARGIN_L
    doc.font(FONT_REGULAR).fontSize(8.5).fillColor('#333')
    doc.text(`• ${item}`, { width: CONTENT_W, align: 'justify', lineGap: 2 })
  }
  doc.moveDown(0.3)
}

function textHeight(doc: PDFKit.PDFDocument, text: string, width: number, bold = false): number {
  doc.font(bold ? FONT_BOLD : FONT_REGULAR).fontSize(8)
  return Math.max(16, doc.heightOfString(text || '—', { width: width - 10 }) + 10)
}

function strokeCell(doc: PDFKit.PDFDocument, x: number, y: number, w: number, h: number, fill?: string) {
  if (fill) doc.rect(x, y, w, h).fill(fill)
  doc.rect(x, y, w, h).strokeColor(BORDER).lineWidth(0.5).stroke()
}

export function drawKeyValueTable(doc: PDFKit.PDFDocument, rows: { label: string; value: string }[]) {
  const labelW = 165
  const valueW = CONTENT_W - labelW
  for (const row of rows) {
    const h = Math.max(textHeight(doc, row.label, labelW, true), textHeight(doc, row.value, valueW))
    if (doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y
    strokeCell(doc, MARGIN_L, y, labelW, h, TABLE_HEADER_BG)
    strokeCell(doc, MARGIN_L + labelW, y, valueW, h)
    doc.fillColor('#222').font(FONT_BOLD).fontSize(8)
    doc.text(row.label, MARGIN_L + 5, y + 5, { width: labelW - 10 })
    doc.font(FONT_REGULAR)
    doc.text(row.value || '—', MARGIN_L + labelW + 5, y + 5, { width: valueW - 10 })
    doc.y = y + h
  }
  doc.y += 6
}

export function drawQuadGridTable(doc: PDFKit.PDFDocument, items: { label: string; value: string }[]) {
  const half = CONTENT_W / 2
  const labelW = 88
  const valueW = half - labelW

  for (let i = 0; i < items.length; i += 2) {
    const left = items[i]
    const right = items[i + 1]
    const h = Math.max(
      textHeight(doc, left?.value ?? '', valueW),
      right ? textHeight(doc, right.value, valueW) : 16,
      16
    )
    if (doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y

    const drawPair = (x: number, item?: { label: string; value: string }) => {
      if (!item) {
        strokeCell(doc, x, y, half, h)
        return
      }
      strokeCell(doc, x, y, labelW, h, TABLE_HEADER_BG)
      strokeCell(doc, x + labelW, y, valueW, h)
      doc.fillColor('#222').font(FONT_BOLD).fontSize(7.5)
      doc.text(item.label, x + 4, y + 4, { width: labelW - 8, lineBreak: false })
      doc.font(FONT_REGULAR)
      doc.text(item.value || '—', x + labelW + 4, y + 4, { width: valueW - 8 })
    }

    drawPair(MARGIN_L, left)
    drawPair(MARGIN_L + half, right)
    doc.y = y + h
  }
  doc.y += 6
}

export function drawDataTable(doc: PDFKit.PDFDocument, headers: string[], rows: string[][], colWidths: number[]) {
  const total = colWidths.reduce((a, b) => a + b, 0)
  const scale = CONTENT_W / total
  const widths = colWidths.map((w) => w * scale)

  const drawRow = (cells: string[], header = false) => {
    const heights = cells.map((c, i) => textHeight(doc, c, widths[i], header))
    const h = Math.max(...heights, 16)
    if (doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y
    let x = MARGIN_L
    cells.forEach((cell, i) => {
      strokeCell(doc, x, y, widths[i], h, header ? TABLE_HEADER_BG : undefined)
      doc.fillColor('#222').font(header ? FONT_BOLD : FONT_REGULAR).fontSize(7.5)
      doc.text(cell || '—', x + 4, y + 4, { width: widths[i] - 8, align: i === 0 ? 'center' : 'left' })
      x += widths[i]
    })
    doc.y = y + h
  }

  drawRow(headers, true)
  rows.forEach((r) => drawRow(r))
  doc.y += 8
}

export function drawPageHeaders(doc: PDFKit.PDFDocument, reportDate: string, skipPages: number[] = []) {
  const range = doc.bufferedPageRange()
  const total = range.count
  const reportSlug = `${PDF_COMPANY_NAME.toUpperCase().replace(/\s+/g, '_')}_DEGERLEME_RAPORU`

  for (let i = 0; i < total; i++) {
    if (i === 0 || skipPages.includes(i)) continue
    doc.switchToPage(i)
    doc.save()
    doc.rect(0, 0, PAGE_W, HEADER_HEIGHT).fill('#ffffff')
    doc.font(FONT_REGULAR).fontSize(7.5).fillColor('#333333')
    doc.text(reportSlug, MARGIN_L, 30, { lineBreak: false })
    doc.text(String(i + 1), PAGE_W - MARGIN_R - 20, 30, { width: 20, align: 'right', lineBreak: false })
    doc.text(`Rapor Tarihi: ${reportDate || '—'}`, MARGIN_L, 40, { width: CONTENT_W, align: 'right', lineBreak: false })
    doc.moveTo(MARGIN_L, HEADER_HEIGHT - 3)
      .lineTo(PAGE_W - MARGIN_R, HEADER_HEIGHT - 3)
      .strokeColor('#cccccc')
      .lineWidth(0.5)
      .stroke()
    doc.restore()
  }
}

export function drawCoverPage(
  doc: PDFKit.PDFDocument,
  data: {
    propertyNatureLabel: string
    locationLabel: string
    summary: {
      requestedBy: string
      customerName: string
      subjectDescription: string
      requestDate: string
      reportDate: string
      address: { full: string; city: string; district: string }
    }
  },
  meta: { propertyTitle: string; reportNo?: string | null; reportDate: string },
  coverImage: Buffer | null
) {
  doc.font(FONT_BOLD).fontSize(16).fillColor('#1a365d')
  doc.text(PDF_COMPANY_NAME.toUpperCase(), MARGIN_L, 120, { width: CONTENT_W, align: 'center' })
  doc.font(FONT_BOLD).fontSize(18).fillColor('#000')
  doc.text('GAYRİMENKUL DEĞERLEME RAPORU', MARGIN_L, 155, { width: CONTENT_W, align: 'center' })
  doc.font(FONT_BOLD).fontSize(12).fillColor('#444')
  doc.text(data.propertyNatureLabel || '—', MARGIN_L, 190, { width: CONTENT_W, align: 'center' })

  doc.y = 230
  drawSectionBar(doc, 'RAPOR BİLGİLERİ')
  drawKeyValueTable(doc, [
    { label: 'DEĞERLEMEYİ TALEP EDEN', value: data.summary.requestedBy || data.summary.customerName },
    { label: 'MÜŞTERİ ADI', value: data.summary.customerName },
    { label: 'RAPOR NO', value: meta.reportNo || '—' },
    { label: 'DEĞERLEME KONUSU', value: data.summary.subjectDescription || meta.propertyTitle },
    { label: 'TALEP TARİHİ', value: data.summary.requestDate },
    { label: 'RAPOR TARİHİ', value: meta.reportDate || data.summary.reportDate },
    {
      label: 'GAYRİMENKULÜN AÇIK ADRESİ',
      value: data.summary.address.full || `${data.summary.address.city} / ${data.summary.address.district}`,
    },
    { label: 'KONUM', value: data.locationLabel || '—' },
  ])

  if (coverImage) {
    ensureSpace(doc, 200)
    try {
      doc.image(coverImage, MARGIN_L + 30, doc.y + 10, { fit: [CONTENT_W - 60, 220], align: 'center', valign: 'center' })
      doc.y += 230
    } catch {
      /* skip */
    }
  }
}

export type PreparedPhoto = {
  image: Buffer
  caption: string | null
  originalFileName: string
}

export function photoCaptionLabel(photo: PreparedPhoto, index: number): string {
  if (photo.caption?.trim()) return photo.caption.trim()
  const base = photo.originalFileName
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
  if (base && !/^(PXL_|IMG_|DSC|WP_|photo)/i.test(base)) return base
  return `Fotoğraf ${index + 1}`
}

export function drawPhotoPages(doc: PDFKit.PDFDocument, photos: PreparedPhoto[], sectionNo = '9') {
  if (!photos.length) return
  photos.forEach((photo, index) => {
    beginPage(doc)
    if (index === 0) drawSectionBar(doc, `${sectionNo}. FOTOĞRAFLAR`)
    const label = photoCaptionLabel(photo, index)
    doc.x = MARGIN_L
    doc.font(FONT_BOLD).fontSize(10).fillColor('#333').text(label, { width: CONTENT_W, align: 'center' })
    doc.moveDown(0.4)
    const imgTop = doc.y
    const maxH = PAGE_BOTTOM - imgTop - 12
    try {
      doc.image(photo.image, MARGIN_L, imgTop, { fit: [CONTENT_W, maxH], align: 'center' })
    } catch {
      doc.rect(MARGIN_L, imgTop, CONTENT_W, 120).stroke(BORDER)
      doc.font(FONT_REGULAR).fontSize(9).text('(Görsel yüklenemedi)', { align: 'center' })
    }
  })
}

export function drawAttachmentImagePage(
  doc: PDFKit.PDFDocument,
  sectionTitle: string,
  subtitle: string | null,
  image: Buffer
) {
  beginPage(doc)
  drawSectionBar(doc, sectionTitle)
  if (subtitle) {
    doc.x = MARGIN_L
    doc.font(FONT_BOLD).fontSize(9).fillColor('#444').text(subtitle, { width: CONTENT_W })
    doc.moveDown(0.3)
  }
  const imgTop = doc.y + 4
  const maxH = PAGE_BOTTOM - imgTop - 8
  try {
    doc.image(image, MARGIN_L, imgTop, { fit: [CONTENT_W, maxH], align: 'center' })
  } catch {
    doc.font(FONT_REGULAR).fontSize(9).text('(Görsel yüklenemedi)', { align: 'center' })
  }
}

export function drawSignatureStampSection(doc: PDFKit.PDFDocument, images: Buffer[]) {
  if (!images.length) return
  beginPage(doc)
  doc.font(FONT_BOLD).fontSize(14).fillColor('#1a365d')
  doc.text(PDF_COMPANY_NAME.toUpperCase(), { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.3)
  doc.font(FONT_BOLD).fontSize(12).fillColor('#000')
  doc.text('GAYRİMENKUL DEĞERLEME RAPORU', { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.5)
  doc.font(FONT_REGULAR).fontSize(9).fillColor('#555')
  doc.text('Onay — İmza ve Kaşe', { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.6)
  const startY = doc.y
  const usableH = PAGE_BOTTOM - startY - 8
  if (images.length === 1) {
    try {
      doc.image(images[0], MARGIN_L, startY, { fit: [CONTENT_W, usableH], align: 'center' })
    } catch {
      doc.text('(İmza/kaşe görseli yüklenemedi)', { align: 'center' })
    }
    return
  }
  const gap = 12
  const colW = (CONTENT_W - gap) / 2
  const cellH = Math.min(260, Math.floor(usableH / Math.ceil(images.length / 2)))
  let col = 0
  let rowY = startY
  for (const img of images) {
    if (col === 0 && rowY + cellH > PAGE_BOTTOM) {
      beginPage(doc)
      rowY = doc.y
    }
    const x = MARGIN_L + col * (colW + gap)
    try {
      doc.image(img, x, rowY, { fit: [colW, cellH], align: 'center', valign: 'center' })
    } catch {
      doc.rect(x, rowY, colW, cellH).stroke(BORDER)
    }
    col++
    if (col >= 2) {
      col = 0
      rowY += cellH + gap
    }
  }
}
