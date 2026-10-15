import PDFDocument from 'pdfkit'
import { resolveFontPaths, registerPdfFonts, FONT_REGULAR, FONT_BOLD } from './spk-pdf-fonts'
import { resolvePdfLogo } from './spk-pdf-brand'
import { agreementSections, type SaleAgreementData } from './sale-agreement'

export async function generateBrandedDocumentPdf(title: string, sections: {title: string; paragraphs: string[]}[], signers: {label: string; name: string; tc: string; signature?: Buffer | null}[]): Promise<Buffer> {
  const fonts = resolveFontPaths()
  const doc = new PDFDocument({ size: 'A4', margins: { top: 100, bottom: 45, left: 36, right: 36 }, font: fonts.regular, bufferPages: true, info: { Title: title, Author: 'New World Emlak' } })
  registerPdfFonts(doc, fonts)
  const result = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = []
    doc.on('data', b => chunks.push(b)); doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject)
  })
  const width = doc.page.width - 72
  const space = (height: number) => { if (doc.y + height > doc.page.height - 48) doc.addPage() }
  for (const section of sections) {
    space(58)
    doc.font(FONT_BOLD).fontSize(10).fillColor('#173B72').text(section.title, 36, doc.y, { width })
    doc.moveDown(.45)
    for (const text of section.paragraphs) {
      doc.font(FONT_REGULAR).fontSize(9.5)
      if (section === sections[sections.length - 1] && text === section.paragraphs[section.paragraphs.length - 1]) space(Math.min(500, doc.heightOfString(text, {width, lineGap: 2})) + 115)
      doc.font(FONT_REGULAR).fontSize(9.5).fillColor('#111111').text(text, 36, doc.y, { width, align: 'justify', lineGap: 2 })
      doc.moveDown(.4)
    }
    doc.moveDown(.2)
  }
  space(100)
  const y = doc.y + 8
  doc.moveTo(36, y).lineTo(doc.page.width - 36, y).strokeColor('#A6B5C9').lineWidth(.5).stroke()
  const col = width / signers.length
  signers.forEach((p, i) => {
    const x = 36 + col * i
    doc.font(FONT_BOLD).fontSize(8).fillColor('#111111').text(p.label, x, y + 8, { width: col - 8 })
    doc.font(FONT_REGULAR).fontSize(9).text(p.name, x, doc.y + 5, { width: col - 8 })
    if (p.tc) doc.text(`T.C.: ${p.tc}`, x, doc.y + 3, { width: col - 8 })
    doc.text('İmza:', x, doc.y + 4, { width: col - 8 })
    // A captured signature (PNG) is drawn under the label; otherwise the space stays blank for ink.
    if (p.signature) doc.image(p.signature, x, doc.y + 2, { fit: [Math.min(col - 12, 150), 50] })
  })
  const pages = doc.bufferedPageRange(), logo = resolvePdfLogo()
  for (let n = 0; n < pages.count; n++) {
    doc.switchToPage(n)
    if (logo) doc.image(logo, 36, 27, { fit: [91, 52] })
    doc.font(FONT_BOLD).fontSize(13).fillColor('#173B72').text(title.toLocaleUpperCase('tr-TR'), 145, 33, { width: width - 109, align: 'right' })
    doc.moveTo(36, 88).lineTo(doc.page.width - 36, 88).strokeColor('#173B72').lineWidth(1).stroke()
    const footerY = doc.page.height - 28
    doc.moveTo(36, footerY).lineTo(doc.page.width - 36, footerY).strokeColor('#D0D8E3').lineWidth(.4).stroke()
    doc.font(FONT_REGULAR).fontSize(8).fillColor('#607089').text('NEW WORLD EMLAK', 36, footerY + 7, { lineBreak: false })
    doc.text(`${n + 1} / ${pages.count}`, doc.page.width - 65, footerY + 7, { lineBreak: false })
  }
  doc.end()
  return result
}

export function generateSaleAgreementPdf(data: SaleAgreementData) {
  return generateBrandedDocumentPdf(data.kind === 'SWAP' ? 'Gayrimenkul Satış Vaadi ve Takas Sözleşmesi' : 'Gayrimenkul Satış Vaadi Sözleşmesi', agreementSections(data), [{label: 'DEVREDEN', ...data.seller}, ...data.buyers.map((p, i) => ({label: data.kind === 'SWAP' && i === 0 ? 'DEVREDEN / ALICI' : 'ALICI', ...p})), {label: 'TANIK (İSTEĞE BAĞLI)', name: data.witness || 'Ad Soyad:', tc: ''}])
}
