import type PDFKit from 'pdfkit'
import { FONT_BOLD, FONT_REGULAR, registerPdfFonts } from './spk-pdf-fonts'
import { BRAND, PDF_COMPANY_NAME, PDF_LETTERHEAD, letterheadFooterLine, resolvePdfLogo } from './spk-pdf-brand'
import { formatTrDate } from './tr-date'

export const PAGE_W = 595.28
export const PAGE_H = 841.89
export const MARGIN_L = 50
export const MARGIN_R = 50
export const HEADER_HEIGHT = 58
export const FOOTER_HEIGHT = 52
/** İçerik ile alt mavi antet şeridi arasındaki boşluk */
export const FOOTER_CONTENT_GAP = 14
export const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R
export const CONTENT_TOP = HEADER_HEIGHT + 6
/** Akış metin ve tablolar bu çizginin altına inmez */
export const PAGE_BOTTOM = PAGE_H - FOOTER_HEIGHT - FOOTER_CONTENT_GAP
export const SECTION_GAP = 8
/** Bölüm başlamadan önce sayfada en az bu kadar alan yoksa yeni sayfa */
export const MIN_SECTION_SPACE = 90

export function remainingSpace(doc: PDFKit.PDFDocument): number {
  return PAGE_BOTTOM - doc.y
}

export function computeFitHeight(imgW: number, imgH: number, maxW: number, maxH: number): number {
  if (!imgW || !imgH || maxH <= 0) return Math.min(maxH, 120)
  const scale = Math.min(maxW / imgW, maxH / imgH, 1)
  return imgH * scale
}

/** Bölümler arası zorunlu sayfa kırılımı yok — yalnızca yer yetmiyorsa yeni sayfa */
export function ensureSection(doc: PDFKit.PDFDocument, minContentHeight = 72) {
  const needed = 34 + minContentHeight
  if (doc.y <= CONTENT_TOP + 12) return
  if (remainingSpace(doc) < needed) {
    beginPage(doc)
  } else {
    doc.y += SECTION_GAP
    doc.x = MARGIN_L
  }
}

function drawLogo(doc: PDFKit.PDFDocument, logo: Buffer, x: number, y: number, maxW: number, maxH: number, align: 'left' | 'center' = 'left') {
  try {
    doc.image(logo, x, y, { fit: [maxW, maxH], align, valign: 'center' })
  } catch {
    /* logo yüklenemezse metin fallback */
  }
}

function drawLogoCentered(doc: PDFKit.PDFDocument, logo: Buffer, y: number, maxH: number) {
  try {
    doc.image(logo, 0, y, { fit: [PAGE_W, maxH], align: 'center', valign: 'center' })
  } catch {
    /* skip */
  }
}

export function ensureBlock(doc: PDFKit.PDFDocument, blockHeight: number) {
  if (blockHeight <= 0) return
  if (doc.y + blockHeight > PAGE_BOTTOM) beginPage(doc)
}

export function beginPage(doc: PDFKit.PDFDocument) {
  doc.addPage()
  doc.x = MARGIN_L
  doc.y = CONTENT_TOP
}

export function syncCursor(doc: PDFKit.PDFDocument) {
  if (doc.y > PAGE_BOTTOM) doc.y = PAGE_BOTTOM
}

export function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed > PAGE_BOTTOM) beginPage(doc)
}

export function drawSectionBar(doc: PDFKit.PDFDocument, title: string, bindHeight = 0) {
  ensureBlock(doc, 34 + bindHeight)
  const y = doc.y
  doc.save()
  doc.rect(MARGIN_L, y, CONTENT_W, 22).fill(BRAND.primary)
  doc.fillColor(BRAND.white).font(FONT_BOLD).fontSize(10).text(title, MARGIN_L + 10, y + 6, { width: CONTENT_W - 20 })
  doc.rect(MARGIN_L, y + 22, CONTENT_W, 2).fill(BRAND.medium)
  doc.restore()
  doc.x = MARGIN_L
  doc.y = y + 30
}

export function drawParagraph(doc: PDFKit.PDFDocument, text: string) {
  if (remainingSpace(doc) < 28) beginPage(doc)
  doc.x = MARGIN_L
  doc.font(FONT_REGULAR).fontSize(9).fillColor(BRAND.text)
  doc.text(text || '—', { width: CONTENT_W, align: 'justify', lineGap: 3 })
  syncCursor(doc)
}

export function drawSubTitle(doc: PDFKit.PDFDocument, title: string, bindHeight = 0) {
  const titleH = 20
  ensureBlock(doc, titleH + bindHeight)
  doc.x = MARGIN_L
  doc.font(FONT_BOLD).fontSize(9).fillColor(BRAND.primary)
  doc.text(title, { width: CONTENT_W })
  doc.y += titleH - 12
}

export function drawBulletList(doc: PDFKit.PDFDocument, items: string[]) {
  for (const item of items) {
    if (remainingSpace(doc) < 16) beginPage(doc)
    doc.x = MARGIN_L
    doc.font(FONT_REGULAR).fontSize(8.5).fillColor(BRAND.textMuted)
    doc.text(`• ${item}`, { width: CONTENT_W, align: 'justify', lineGap: 2 })
    syncCursor(doc)
  }
  doc.moveDown(0.2)
}

function textHeight(doc: PDFKit.PDFDocument, text: string, width: number, bold = false): number {
  doc.font(bold ? FONT_BOLD : FONT_REGULAR).fontSize(8)
  return Math.max(16, doc.heightOfString(text || '—', { width: width - 10 }) + 10)
}

function strokeCell(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  w: number,
  h: number,
  fill?: string,
  border = BRAND.border
) {
  if (fill) doc.rect(x, y, w, h).fill(fill)
  doc.rect(x, y, w, h).strokeColor(border).lineWidth(0.5).stroke()
}

export function estimateDataTableHeight(
  doc: PDFKit.PDFDocument,
  headers: string[],
  rows: string[][],
  colWidths: number[]
): number {
  const total = colWidths.reduce((a, b) => a + b, 0)
  const scale = CONTENT_W / total
  const widths = colWidths.map((w) => w * scale)
  const rowH = (cells: string[], header = false) => {
    const heights = cells.map((c, i) => textHeight(doc, c, widths[i], header))
    return Math.max(...heights, 16)
  }
  let h = rowH(headers, true)
  for (const r of rows) h += rowH(r)
  return h + 8
}

export function estimateKeyValueTableHeight(
  doc: PDFKit.PDFDocument,
  rows: { label: string; value: string }[]
): number {
  const labelW = 165
  const valueW = CONTENT_W - labelW
  return (
    rows
      .map((row) => Math.max(textHeight(doc, row.label, labelW, true), textHeight(doc, row.value, valueW)))
      .reduce((a, b) => a + b, 0) + 6
  )
}

export function drawKeyValueTable(
  doc: PDFKit.PDFDocument,
  rows: { label: string; value: string }[],
  opts?: { allowPageBreak?: boolean }
) {
  const allowPageBreak = opts?.allowPageBreak !== false
  const labelW = 165
  const valueW = CONTENT_W - labelW
  const rowHeights = rows.map((row) =>
    Math.max(textHeight(doc, row.label, labelW, true), textHeight(doc, row.value, valueW))
  )
  if (allowPageBreak) {
    ensureBlock(doc, rowHeights.reduce((a, b) => a + b, 0) + 6)
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    const h = rowHeights[i]
    if (allowPageBreak && doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y
    strokeCell(doc, MARGIN_L, y, labelW, h, BRAND.light)
    strokeCell(doc, MARGIN_L + labelW, y, valueW, h, BRAND.white)
    doc.fillColor(BRAND.navy).font(FONT_BOLD).fontSize(8)
    doc.text(row.label, MARGIN_L + 5, y + 5, { width: labelW - 10 })
    doc.fillColor(BRAND.text).font(FONT_REGULAR)
    doc.text(row.value || '—', MARGIN_L + labelW + 5, y + 5, { width: valueW - 10 })
    doc.y = y + h
  }
  doc.y += 6
}

export function drawQuadGridTable(doc: PDFKit.PDFDocument, items: { label: string; value: string }[]) {
  const half = CONTENT_W / 2
  const labelW = 88
  const valueW = half - labelW

  const pairHeights: number[] = []
  for (let i = 0; i < items.length; i += 2) {
    const left = items[i]
    const right = items[i + 1]
    pairHeights.push(
      Math.max(
        textHeight(doc, left?.value ?? '', valueW),
        right ? textHeight(doc, right.value, valueW) : 16,
        16
      )
    )
  }
  ensureBlock(doc, pairHeights.reduce((a, b) => a + b, 0) + 6)

  for (let i = 0; i < items.length; i += 2) {
    const left = items[i]
    const right = items[i + 1]
    const h = pairHeights[i / 2]
    if (doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y

    const drawPair = (x: number, item?: { label: string; value: string }) => {
      if (!item) {
        strokeCell(doc, x, y, half, h, BRAND.white)
        return
      }
      strokeCell(doc, x, y, labelW, h, BRAND.light)
      strokeCell(doc, x + labelW, y, valueW, h, BRAND.white)
      doc.fillColor(BRAND.navy).font(FONT_BOLD).fontSize(7.5)
      doc.text(item.label, x + 4, y + 4, { width: labelW - 8, lineBreak: false })
      doc.fillColor(BRAND.text).font(FONT_REGULAR)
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

  const measureRow = (cells: string[], header = false) => {
    const heights = cells.map((c, i) => textHeight(doc, c, widths[i], header))
    return Math.max(...heights, 16)
  }

  const headerH = measureRow(headers, true)
  const rowHeights = rows.map((r) => measureRow(r))
  ensureBlock(doc, headerH + rowHeights.reduce((a, b) => a + b, 0) + 8)

  const drawRow = (cells: string[], header = false, fixedH?: number) => {
    const h = fixedH ?? measureRow(cells, header)
    if (doc.y + h > PAGE_BOTTOM) beginPage(doc)
    const y = doc.y
    let x = MARGIN_L
    cells.forEach((cell, i) => {
      const fill = header ? BRAND.primary : i % 2 === 0 && !header ? BRAND.pale : BRAND.white
      strokeCell(doc, x, y, widths[i], h, fill, header ? BRAND.primary : BRAND.border)
      doc.fillColor(header ? BRAND.white : BRAND.text)
        .font(header ? FONT_BOLD : FONT_REGULAR)
        .fontSize(7.5)
      doc.text(cell || '—', x + 4, y + 4, { width: widths[i] - 8, align: i === 0 ? 'center' : 'left' })
      x += widths[i]
    })
    doc.y = y + h
  }

  drawRow(headers, true, headerH)
  rows.forEach((r, i) => drawRow(r, false, rowHeights[i]))
  doc.y += 8
}

function drawSingleLineCentered(
  doc: PDFKit.PDFDocument,
  text: string,
  y: number,
  color: string,
  fontSize: number
) {
  doc.font(FONT_REGULAR).fontSize(fontSize).fillColor(color)
  const w = doc.widthOfString(text)
  doc.text(text, (PAGE_W - w) / 2, y, { lineBreak: false })
}

export function drawPageFooters(
  doc: PDFKit.PDFDocument,
  fonts: { regular: string; bold: string },
  skipPages: number[] = []
) {
  const total = doc.bufferedPageRange().count
  const footerTop = PAGE_H - FOOTER_HEIGHT
  const line1 = letterheadFooterLine()
  const line2 = PDF_LETTERHEAD.addressLine

  for (let i = 0; i < total; i++) {
    if (skipPages.includes(i)) continue
    doc.switchToPage(i)
    registerPdfFonts(doc, fonts)

    doc.rect(0, footerTop, PAGE_W, FOOTER_HEIGHT).fill(BRAND.navy)
    doc.rect(0, footerTop, PAGE_W, 3).fill(BRAND.medium)

    drawSingleLineCentered(doc, line1, footerTop + 10, BRAND.white, 7)
    drawSingleLineCentered(doc, line2, footerTop + 24, '#c8d9ef', 6.5)
  }
}

export function drawPageHeaders(
  doc: PDFKit.PDFDocument,
  reportDate: string,
  skipPages: number[] = [],
  fonts?: { regular: string; bold: string }
) {
  const total = doc.bufferedPageRange().count
  const logo = resolvePdfLogo()

  for (let i = 0; i < total; i++) {
    if (i === 0 || skipPages.includes(i)) continue
    doc.switchToPage(i)
    if (fonts) registerPdfFonts(doc, fonts)
    doc.save()

    doc.rect(0, 0, PAGE_W, HEADER_HEIGHT).fill(BRAND.navy)
    doc.rect(0, HEADER_HEIGHT - 3, PAGE_W, 3).fill(BRAND.medium)

    if (logo) {
      drawLogo(doc, logo, MARGIN_L, 10, 110, 36)
    } else {
      doc.font(FONT_BOLD).fontSize(9).fillColor(BRAND.white)
      doc.text(PDF_COMPANY_NAME.toUpperCase(), MARGIN_L, 22, { lineBreak: false })
    }

    doc.font(FONT_REGULAR).fontSize(7.5).fillColor(BRAND.white)
    const reportSlug = 'GAYRİMENKUL DEĞERLEME RAPORU'
    const titleX = MARGIN_L + 120
    const titleW = CONTENT_W - 140
    const titleWid = doc.widthOfString(reportSlug)
    doc.text(reportSlug, titleX + (titleW - titleWid) / 2, 16, { lineBreak: false })
    const dateLine = `Rapor Tarihi: ${reportDate || '—'}`
    const dateWid = doc.widthOfString(dateLine)
    doc.text(dateLine, titleX + (titleW - dateWid) / 2, 28, { lineBreak: false })

    doc.font(FONT_BOLD).fontSize(9).fillColor(BRAND.white)
    doc.text(String(i + 1), PAGE_W - MARGIN_R - 24, 22, { width: 24, align: 'right', lineBreak: false })

    doc.restore()
  }
}

export function drawCoverPage(
  doc: PDFKit.PDFDocument,
  data: {
    propertyTitle: string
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
  meta: { propertyTitle: string; reportNo?: string | null; reportDate: string; tapuOwnerName?: string },
  coverImage: Buffer | null
) {
  const logo = resolvePdfLogo()

  // Üst kurumsal bant
  doc.rect(0, 0, PAGE_W, 100).fill(BRAND.navy)
  doc.rect(0, 100, PAGE_W, 4).fill(BRAND.medium)

  if (logo) {
    drawLogoCentered(doc, logo, 22, 56)
  } else {
    doc.font(FONT_BOLD).fontSize(18).fillColor(BRAND.white)
    doc.text(PDF_COMPANY_NAME.toUpperCase(), 0, 40, { width: PAGE_W, align: 'center' })
  }

  doc.font(FONT_BOLD).fontSize(20).fillColor(BRAND.navy)
  doc.text('GAYRİMENKUL DEĞERLEME RAPORU', MARGIN_L, 125, { width: CONTENT_W, align: 'center' })

  doc.font(FONT_BOLD).fontSize(13).fillColor(BRAND.medium)
  doc.text(data.propertyNatureLabel || '—', MARGIN_L, 158, { width: CONTENT_W, align: 'center' })

  if (data.locationLabel) {
    doc.font(FONT_REGULAR).fontSize(10).fillColor(BRAND.textMuted)
    doc.text(data.locationLabel, MARGIN_L, 178, { width: CONTENT_W, align: 'center' })
  }

  // Dekoratif çizgi
  const lineW = 180
  doc.moveTo((PAGE_W - lineW) / 2, 200)
    .lineTo((PAGE_W + lineW) / 2, 200)
    .strokeColor(BRAND.accent)
    .lineWidth(2)
    .stroke()

  const propertyTitle = data.propertyTitle?.trim()
  if (propertyTitle) {
    doc.font(FONT_BOLD).fontSize(12).fillColor(BRAND.navy)
    doc.text(propertyTitle, MARGIN_L, 212, { width: CONTENT_W, align: 'center' })
    doc.y = 236
  } else {
    doc.y = 215
  }

  const coverInfoRows = [
    ...(propertyTitle ? [{ label: 'TAŞINMAZ TANIMI', value: propertyTitle }] : []),
    { label: 'DEĞERLEMEYİ TALEP EDEN', value: data.summary.requestedBy || data.summary.customerName },
    { label: 'MÜŞTERİ ADI', value: data.summary.customerName },
    { label: 'TAPU SAHİBİ', value: meta.tapuOwnerName || '—' },
    { label: 'RAPOR NO', value: meta.reportNo || '—' },
    { label: 'DEĞERLEME KONUSU', value: data.summary.subjectDescription || meta.propertyTitle },
    { label: 'TALEP TARİHİ', value: formatTrDate(data.summary.requestDate) },
    { label: 'RAPOR TARİHİ', value: formatTrDate(meta.reportDate || data.summary.reportDate) },
    {
      label: 'GAYRİMENKULÜN AÇIK ADRESİ',
      value: data.summary.address.full || `${data.summary.address.city} / ${data.summary.address.district}`,
    },
    { label: 'KONUM', value: data.locationLabel || '—' },
  ]
  drawSectionBar(doc, 'RAPOR BİLGİLERİ', estimateKeyValueTableHeight(doc, coverInfoRows))
  drawKeyValueTable(doc, coverInfoRows, { allowPageBreak: false })

  if (coverImage) {
    const spaceLeft = PAGE_BOTTOM - doc.y - 16
    if (spaceLeft >= 100) {
      const frameH = Math.min(200, spaceLeft - 8)
      const frameY = doc.y + 8
      doc.rect(MARGIN_L, frameY, CONTENT_W, frameH).strokeColor(BRAND.border).lineWidth(1).stroke()
      try {
        doc.image(coverImage, MARGIN_L + 4, frameY + 4, {
          fit: [CONTENT_W - 8, frameH - 8],
          align: 'center',
          valign: 'center',
        })
        doc.y = frameY + frameH + 8
      } catch {
        /* skip */
      }
    }
  }

  doc.y = Math.min(doc.y, PAGE_BOTTOM)
}

export type PreparedPhoto = {
  image: Buffer
  caption: string | null
  originalFileName: string
  width: number
  height: number
}

export function drawImageBlock(
  doc: PDFKit.PDFDocument,
  image: Buffer,
  imgW: number,
  imgH: number,
  opts?: { caption?: string | null; captionBold?: boolean; minHeight?: number }
): number {
  const caption = opts?.caption?.trim()
  const captionBlock = caption ? 22 : 0
  let spaceLeft = PAGE_BOTTOM - doc.y - captionBlock - 8
  if (spaceLeft < 80) {
    beginPage(doc)
    spaceLeft = PAGE_BOTTOM - doc.y - captionBlock - 8
  }

  const displayH = computeFitHeight(imgW, imgH, CONTENT_W, Math.max(spaceLeft, 60))
  const imgTop = doc.y

  if (caption) {
    doc.x = MARGIN_L
    doc.font(opts?.captionBold ? FONT_BOLD : FONT_REGULAR)
      .fontSize(opts?.captionBold ? 10 : 9)
      .fillColor(opts?.captionBold ? BRAND.primary : BRAND.textMuted)
    doc.text(caption, { width: CONTENT_W, align: opts?.captionBold ? 'center' : 'left' })
    doc.y = imgTop + captionBlock
  }

  const drawTop = doc.y
  try {
    doc.image(image, MARGIN_L, drawTop, { fit: [CONTENT_W, displayH], align: 'center' })
  } catch {
    doc.rect(MARGIN_L, drawTop, CONTENT_W, 60).stroke(BRAND.border)
    doc.font(FONT_REGULAR).fontSize(9).fillColor(BRAND.textMuted)
    doc.text('(Görsel yüklenemedi)', MARGIN_L, drawTop + 20, { width: CONTENT_W, align: 'center' })
    doc.y = drawTop + 68
    syncCursor(doc)
    return 68 + captionBlock
  }
  doc.y = drawTop + displayH + 8
  syncCursor(doc)
  return displayH + captionBlock + 8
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

export function drawPhotoPages(doc: PDFKit.PDFDocument, photos: PreparedPhoto[], sectionTitle = '11. FOTOĞRAFLAR') {
  if (!photos.length) return

  const gap = 10
  const colW = (CONTENT_W - gap) / 2
  const captionH = 16
  const maxImgH = 195
  let col = 0
  let rowY = doc.y
  let sectionOpened = false
  let lastCellH = 0

  photos.forEach((photo, index) => {
    const imgH = computeFitHeight(photo.width, photo.height, colW, maxImgH)
    const cellH = captionH + imgH + gap
    lastCellH = cellH

    if (!sectionOpened) {
      if (remainingSpace(doc) < 40 + cellH) beginPage(doc)
      drawSectionBar(doc, sectionTitle)
      sectionOpened = true
      rowY = doc.y
      col = 0
    }

    if (col === 0 && rowY + cellH > PAGE_BOTTOM) {
      beginPage(doc)
      rowY = doc.y
      col = 0
    }

    const x = MARGIN_L + col * (colW + gap)
    const label = photoCaptionLabel(photo, index)
    doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.primary)
    doc.text(label, x, rowY + 2, { width: colW, align: 'center', lineBreak: false })
    try {
      doc.image(photo.image, x, rowY + captionH, { fit: [colW, imgH], align: 'center' })
    } catch {
      doc.rect(x, rowY + captionH, colW, 60).stroke(BRAND.border)
    }

    col++
    if (col >= 2) {
      col = 0
      rowY += cellH
    }
  })

  doc.y = col > 0 ? rowY + lastCellH : rowY
  syncCursor(doc)
}

export function drawAttachmentImagePage(
  doc: PDFKit.PDFDocument,
  sectionTitle: string,
  subtitle: string | null,
  image: Buffer,
  imgW = CONTENT_W,
  imgH = 800,
  opts?: { showSectionBar?: boolean }
) {
  const showBar = opts?.showSectionBar !== false
  const estImg = computeFitHeight(imgW, imgH, CONTENT_W, PAGE_BOTTOM - CONTENT_TOP - 80)
  const needed = (showBar ? 36 : 0) + (subtitle ? 22 : 0) + estImg + 12
  if (remainingSpace(doc) < needed) beginPage(doc)

  if (showBar) drawSectionBar(doc, sectionTitle)

  drawImageBlock(doc, image, imgW, imgH, { caption: subtitle })
}

export function drawSignatureStampSection(doc: PDFKit.PDFDocument, images: Buffer[]) {
  if (!images.length) return

  const headerBlock = 100
  const minStamp = 180
  if (remainingSpace(doc) < headerBlock + minStamp) beginPage(doc)

  const startY = doc.y
  const onFreshPage = startY <= CONTENT_TOP + 8

  if (onFreshPage) {
    const logo = resolvePdfLogo()
    doc.rect(0, 0, PAGE_W, 72).fill(BRAND.navy)
    doc.rect(0, 72, PAGE_W, 3).fill(BRAND.medium)
    if (logo) {
      drawLogo(doc, logo, (PAGE_W - 160) / 2, 14, 160, 44)
    } else {
      doc.font(FONT_BOLD).fontSize(14).fillColor(BRAND.white)
      doc.text(PDF_COMPANY_NAME.toUpperCase(), MARGIN_L, 28, { width: CONTENT_W, align: 'center' })
    }
    doc.y = 88
  } else {
    doc.y += SECTION_GAP
  }

  doc.font(FONT_BOLD).fontSize(12).fillColor(BRAND.navy)
  doc.text('GAYRİMENKUL DEĞERLEME RAPORU', { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.3)
  doc.font(FONT_REGULAR).fontSize(9).fillColor(BRAND.textMuted)
  doc.text('Onay — İmza ve Kaşe', { width: CONTENT_W, align: 'center' })
  doc.moveDown(0.5)

  const stampTop = doc.y
  const usableH = PAGE_BOTTOM - stampTop - 8
  if (images.length === 1) {
    try {
      doc.image(images[0], MARGIN_L, stampTop, { fit: [CONTENT_W, usableH], align: 'center' })
    } catch {
      doc.text('(İmza/kaşe görseli yüklenemedi)', { align: 'center' })
    }
    return
  }
  const gap = 12
  const colW = (CONTENT_W - gap) / 2
  const cellH = Math.min(260, Math.floor(usableH / Math.ceil(images.length / 2)))
  let col = 0
  let rowY = stampTop
  for (const img of images) {
    if (col === 0 && rowY + cellH > PAGE_BOTTOM) {
      beginPage(doc)
      rowY = doc.y
    }
    const x = MARGIN_L + col * (colW + gap)
    try {
      doc.image(img, x, rowY, { fit: [colW, cellH], align: 'center', valign: 'center' })
    } catch {
      doc.rect(x, rowY, colW, cellH).stroke(BRAND.border)
    }
    col++
    if (col >= 2) {
      col = 0
      rowY += cellH + gap
    }
  }
}

/** SPK belgeleri + diploma/oda kaydı — tek sayfaya sıkıştırılmış grid */
export function drawExpertCredentialsPage(
  doc: PDFKit.PDFDocument,
  items: { image: Buffer; width: number; height: number; label: string }[]
) {
  if (!items.length) return

  const headerH = 36
  const gap = 8
  const cols = items.length >= 2 ? 2 : 1
  const rows = Math.ceil(items.length / cols)
  const captionH = 14
  const usableH = PAGE_BOTTOM - doc.y - headerH - 12
  const rowH = Math.max(80, Math.floor((usableH - gap * (rows - 1)) / rows) - captionH)

  if (remainingSpace(doc) < headerH + rowH + 20) beginPage(doc)

  drawSectionBar(doc, 'DEĞERLEME UZMANI BELGELERİ')
  const colW = (CONTENT_W - gap * (cols - 1)) / cols
  let col = 0
  let rowY = doc.y

  items.forEach((item) => {
    const x = MARGIN_L + col * (colW + gap)
    doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.primary)
    doc.text(item.label, x, rowY + 2, { width: colW, lineBreak: false })
    const imgTop = rowY + captionH
    try {
      doc.image(item.image, x, imgTop, { fit: [colW, rowH], align: 'center', valign: 'center' })
    } catch {
      doc.rect(x, imgTop, colW, rowH).stroke(BRAND.border)
    }
    col++
    if (col >= cols) {
      col = 0
      rowY += captionH + rowH + gap
    }
  })
  doc.y = col > 0 ? rowY + captionH + rowH : rowY
  syncCursor(doc)
}
