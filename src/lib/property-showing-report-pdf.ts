import { readFile } from 'fs/promises'
import path from 'path'
import type PDFKit from 'pdfkit'
import QRCode from 'qrcode'
import sharp from 'sharp'
import { prisma } from '@/lib/db'
import { canonicalMediaKey, normalizeMediaRef } from '@/lib/mediaRef'
import { orderedPropertyImages, propertyVideo } from '@/lib/property-media'
import { ensurePdfkitAfmAssets } from '@/lib/pdfkit-afm'
import { BRAND, PDF_COMPANY_NAME, resolvePdfLogo } from '@/lib/spk-pdf-brand'
import { FONT_BOLD, FONT_REGULAR, registerPdfFonts, resolveFontPaths } from '@/lib/spk-pdf-fonts'
import { drawPageFooters, FOOTER_HEIGHT, PAGE_H, PAGE_W } from '@/lib/spk-pdf-tables'
import { EXCHANGE_TYPES, PAYMENT_METHODS, PURCHASE_TIMELINES } from '@/lib/showing-feedback'

/** Gösterim sırasında / sonrasında danışmanın doldurduğu alanlar. Boş alanlar elle doldurulmak üzere çizgili basılır. */
export type ShowingReportInput = {
  visitorName?: string
  visitorPhone?: string
  comments?: string
  weaknesses?: string
  offerPrice?: string
  offerCurrency?: string
  showingDate?: string
  advisorName?: string
  // Arka sayfa
  paymentMethods?: string[]
  downPayment?: string
  termMonths?: string
  monthlyInstallment?: string
  purchaseTimeline?: string
  exchangeType?: string
  exchangeDetails?: string
  exchangeValue?: string
  notes?: string
}

/** Arka sayfadaki gösterim formu maddeleri. Hukukçu kontrolünden geçirilmesi önerilir. */
export const SHOWING_FORM_TERMS = [
  'Bu form, ön yüzde bilgileri yer alan taşınmazın New World Emlak aracılığıyla müşteriye gösterildiğini belgelemek amacıyla düzenlenmiştir.',
  'Müşteri, gösterilen taşınmaz için malik ile doğrudan veya başka bir aracı üzerinden görüşme ve işlem yapmayacağını; satın alma ya da kiralama sürecini New World Emlak aracılığıyla yürüteceğini kabul eder.',
  'Taşınmazın müşteri veya birinci derece yakınları tarafından satın alınması ya da kiralanması halinde, aşağıda belirtilen hizmet bedeli Taşınmaz Ticareti Hakkında Yönetmelik hükümleri çerçevesinde müşteri tarafından ödenir.',
  'Bu formda yazılan teklif, ödeme ve takas bilgileri bağlayıcı değildir; malike iletilir. Tarafların anlaşması halinde ayrıca yazılı sözleşme yapılır.',
  'İlan bilgileri malik beyanına dayanır. Tapu, imar ve borç durumu işlem öncesinde resmî kayıtlardan teyit edilir.',
  'Müşterinin bu formda paylaştığı kişisel veriler 6698 sayılı KVKK kapsamında yalnızca bu gayrimenkul hizmetinin yürütülmesi amacıyla işlenir.',
]

function drawHeader(doc: PDFKit.PDFDocument, subtitle: string) {
  // Üst antet (eksper raporu ile aynı lacivert şerit + logo)
  doc.rect(0, 0, PAGE_W, HEADER_H).fill(BRAND.navy)
  doc.rect(0, HEADER_H - 3, PAGE_W, 3).fill(BRAND.medium)
  const logo = resolvePdfLogo()
  if (logo) {
    try {
      doc.image(logo, M, 9, { fit: [96, 42], valign: 'center' })
    } catch {
      /* logo çizilemezse metin yeterli */
    }
  } else {
    doc.font(FONT_BOLD).fontSize(10).fillColor(BRAND.white).text(PDF_COMPANY_NAME.toUpperCase(), M, 24, { lineBreak: false })
  }
  doc.font(FONT_BOLD).fontSize(13).fillColor(BRAND.white).text('GÖSTERİM YORUM BELGESİ', M + 110, 16, { width: W - 110, align: 'right', lineBreak: false })
  doc.font(FONT_REGULAR).fontSize(7.5).fillColor('#c8d9ef').text(subtitle, M + 110, 36, { width: W - 110, align: 'right', lineBreak: false, ellipsis: true })
}

/** İşaretli/boş kutucuk + etiket; kapladığı genişliği döndürür. */
function checkbox(doc: PDFKit.PDFDocument, x: number, y: number, label: string, checked: boolean): number {
  doc.rect(x, y, 9, 9).strokeColor(BRAND.primary).lineWidth(0.8).stroke()
  if (checked) {
    doc.moveTo(x + 2, y + 4.8).lineTo(x + 4, y + 7).lineTo(x + 7.5, y + 2).strokeColor(BRAND.navy).lineWidth(1.4).stroke()
  }
  doc.font(checked ? FONT_BOLD : FONT_REGULAR).fontSize(8.5).fillColor(BRAND.text)
  doc.text(label, x + 13, y + 0.5, { lineBreak: false })
  return 13 + doc.widthOfString(label) + 16
}

function checkboxRow(doc: PDFKit.PDFDocument, title: string, options: readonly (readonly [string, string])[], selected: string[], y: number) {
  doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.navy).text(title, M, y + 0.5, { width: 110, lineBreak: false })
  let x = M + 112
  for (const [key, label] of options) x += checkbox(doc, x, y, label, selected.includes(key))
  return y + 18
}

function drawBackPage(doc: PDFKit.PDFDocument, input: ShowingReportInput) {
  let y = HEADER_H + 14
  const third = (W - 16) / 3

  // ── Ödeme / vade
  y = sectionTitle(doc, 'ÖDEME VE VADE TERCİHİ', y)
  y = checkboxRow(doc, 'Ödeme şekli', PAYMENT_METHODS, input.paymentMethods ?? [], y)
  y = checkboxRow(doc, 'Satın alma zamanı', PURCHASE_TIMELINES, input.purchaseTimeline ? [input.purchaseTimeline] : [], y)
  y += 2
  field(doc, 'Peşinat Tutarı', fmtOffer(input.downPayment, input.offerCurrency), M, y, third)
  field(doc, 'Vade (Ay)', input.termMonths ? `${input.termMonths} ay` : '', M + third + 8, y, third)
  field(doc, 'Aylık Taksit', fmtOffer(input.monthlyInstallment, input.offerCurrency), M + (third + 8) * 2, y, third)
  y += 34 + 12

  // ── Takas
  y = sectionTitle(doc, 'TAKAS TEKLİFİ', y)
  y = checkboxRow(doc, 'Takas edilecek', EXCHANGE_TYPES, input.exchangeType ? [input.exchangeType] : [], y)
  y += 2
  field(doc, 'Takas Değeri (Müşteri Beyanı)', fmtOffer(input.exchangeValue, input.offerCurrency), M, y, third)
  field(doc, 'Konum / Marka - Model', '', M + third + 8, y, third)
  field(doc, 'm² - Oda / Yıl - Km', '', M + (third + 8) * 2, y, third)
  y += 34 + 6
  textBox(doc, 'TAKAS DETAYLARI (adres, tapu durumu, araç bilgisi, borç vb.)', input.exchangeDetails, M, y, W, 92)
  y += 92 + 12

  // ── Maddeler + onay (sayfanın altına sabitlenir), notlar aradaki alanı doldurur
  doc.font(FONT_REGULAR).fontSize(7.3)
  const termsW = W - 22
  const termsH = SHOWING_FORM_TERMS.reduce((h, t) => h + doc.heightOfString(t, { width: termsW, lineGap: 1 }) + 3, 0)
  const feeH = 20
  const approveH = 46
  const termsBlockH = 24 + termsH + feeH + approveH
  const termsTop = BOTTOM - termsBlockH

  y = sectionTitle(doc, 'NOTLAR', y)
  textBox(doc, 'DANIŞMAN / MÜŞTERİ NOTLARI', input.notes, M, y, W, Math.max(60, termsTop - y - 12))

  y = sectionTitle(doc, 'GÖSTERİM FORMU MADDELERİ', termsTop)
  SHOWING_FORM_TERMS.forEach((t, i) => {
    doc.font(FONT_BOLD).fontSize(7.3).fillColor(BRAND.primary).text(`${i + 1}.`, M, y, { width: 14, lineBreak: false })
    doc.font(FONT_REGULAR).fontSize(7.3).fillColor(BRAND.text).text(t, M + 14, y, { width: termsW, lineGap: 1, align: 'justify' })
    y = doc.y + 3
  })
  doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.navy).text('Hizmet bedeli:', M, y + 4, { lineBreak: false })
  doc.font(FONT_REGULAR).fontSize(8).fillColor(BRAND.text).text('Satış bedelinin  % ........ + KDV   /   Kiralamada ........ aylık kira bedeli + KDV', M + 70, y + 4, { lineBreak: false })
  y += feeH

  // Müşteri onayı
  const half = (W - 8) / 2
  for (const [i, label, name] of [
    [0, 'Yukarıdaki maddeleri okudum, kabul ediyorum.  MÜŞTERİ', input.visitorName],
    [1, 'EMLAK DANIŞMANI', input.advisorName],
  ] as const) {
    const sx = M + i * (half + 8)
    doc.rect(sx, y, half, approveH - 4).strokeColor(BRAND.border).lineWidth(0.6).stroke()
    doc.font(FONT_BOLD).fontSize(7.2).fillColor(BRAND.navy).text(label, sx + 6, y + 5, { width: half - 12, lineBreak: false, ellipsis: true })
    doc.font(FONT_REGULAR).fontSize(7.5).fillColor(BRAND.textMuted).text('Ad Soyad:', sx + 6, y + 19, { lineBreak: false })
    if (name?.trim()) doc.font(FONT_BOLD).fontSize(8).fillColor(BRAND.text).text(name.trim(), sx + 50, y + 18.5, { width: half / 2 - 50, lineBreak: false, ellipsis: true })
    doc.font(FONT_REGULAR).fontSize(7.5).fillColor(BRAND.textMuted).text('İmza:', sx + half / 2 + 10, y + 19, { lineBreak: false })
    doc.moveTo(sx + half / 2 + 36, y + approveH - 14).lineTo(sx + half - 8, y + approveH - 14).strokeColor('#c9d6e6').lineWidth(0.5).stroke()
  }
}

type ReportProperty = {
  id: string
  title: string
  type: string
  propertyType: string
  rooms: string | null
  bedrooms: number | null
  bathrooms: number | null
  sqftGross: number | null
  sqftNet: number | null
  floor: number | null
  totalFloors: number | null
  buildingAge: number | null
  heating: string | null
  facade: string | null
  address: string | null
  neighborhood: string | null
  district: string | null
  city: string | null
  price: number | null
  currency: string
  deedStatus: string | null
  mainimage: string | null
  promoVideo: string | null
  publishOnWebsite: boolean
  extra: unknown
  images: { url: string }[]
}

const M = 28 // sayfa kenar boşluğu
const W = PAGE_W - M * 2
const HEADER_H = 62
const BOTTOM = PAGE_H - FOOTER_HEIGHT - 8

const TYPE_LABELS: Record<string, string> = {
  Sale: 'Satılık',
  Satilik: 'Satılık',
  Rent: 'Kiralık',
  Kiralik: 'Kiralık',
  'Gunluk Kiralik': 'Günlük Kiralık',
  Devren: 'Devren',
}

/** Web sitesindeki ilan adresi. `WEBSITE_LISTING_URL` içinde `{id}` ilan kimliğiyle değiştirilir. */
export function websiteListingUrl(propertyId: string): string {
  const template = process.env.WEBSITE_LISTING_URL || 'https://www.newworldemlak.com.tr/ilan/{id}'
  return template.includes('{id}') ? template.replace('{id}', encodeURIComponent(propertyId)) : `${template.replace(/\/$/, '')}/${encodeURIComponent(propertyId)}`
}

function publicBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || '').replace(/\/$/, '')
}

/** Tanıtım videosunun telefonla açılabilecek adresi (YouTube/Instagram veya CRM medya bağlantısı). */
export function promoVideoUrl(promoVideo: string | null): string | null {
  let video
  try {
    video = propertyVideo(promoVideo)
  } catch {
    return null
  }
  if (!video) return null
  if (video.kind !== 'file') return video.ref
  const base = publicBaseUrl()
  const key = canonicalMediaKey(video.ref)
  if (!base || !key) return null
  return key.startsWith('db_') ? `${base}/api/media/${encodeURIComponent(key)}` : `${base}/uploads/${encodeURIComponent(key)}`
}

/** StoredMedia (db_*) veya public/uploads içindeki görseli PDF için küçültülmüş JPEG olarak yükler. */
async function loadMediaImage(ref: string | null | undefined, maxWidth: number): Promise<Buffer | null> {
  const normalized = normalizeMediaRef(ref)
  if (!normalized || /^https?:\/\//i.test(normalized)) return null
  const key = canonicalMediaKey(normalized)
  if (!key) return null
  let raw: Buffer | null = null
  if (key.startsWith('db_')) {
    const row = await prisma.storedMedia.findUnique({ where: { mediaKey: key }, select: { content: true, mimeType: true } })
    if (row && row.mimeType.startsWith('image/')) raw = Buffer.from(row.content)
  } else if (/^[a-zA-Z0-9_\-.]+$/.test(key)) {
    raw = await readFile(path.join(process.cwd(), 'public', 'uploads', key)).catch(() => null)
  }
  if (!raw) return null
  try {
    return await sharp(raw).rotate().flatten({ background: '#ffffff' }).resize({ width: maxWidth, withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer()
  } catch {
    return null
  }
}

async function qrPng(url: string | null): Promise<Buffer | null> {
  if (!url) return null
  try {
    return await QRCode.toBuffer(url, { type: 'png', margin: 1, width: 300, errorCorrectionLevel: 'M', color: { dark: BRAND.navy, light: '#ffffff' } })
  } catch {
    return null
  }
}

function fmtNumber(n: number | null | undefined, suffix = ''): string | null {
  if (n == null || !Number.isFinite(n)) return null
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(n)}${suffix}`
}

function fmtMoney(amount: number | null, currency: string): string {
  if (amount == null || !Number.isFinite(amount)) return 'Fiyat sorulur'
  const code = currency === 'TRY' ? 'TL' : currency || 'TL'
  return `${fmtNumber(amount)} ${code}`
}

/** "2.500.000" / "2500000" gibi girişleri biçimler; sayı değilse olduğu gibi bırakır. */
function fmtOffer(raw: string | undefined, currency: string | undefined): string {
  const text = (raw || '').trim()
  if (!text) return ''
  const digits = text.replace(/[.\s]/g, '').replace(',', '.')
  const n = Number(digits)
  const code = (currency || 'TL').replace('TRY', 'TL')
  return Number.isFinite(n) && /^[\d.,\s]+$/.test(text) ? `${fmtNumber(n)} ${code}` : text
}

function extraFeatureList(extra: unknown): string[] {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return []
  const e = extra as Record<string, unknown>
  const keys = ['featuresInterior', 'featuresExterior', 'featuresView', 'featuresFacade', 'featuresNeighborhood', 'featuresAccessibility']
  const out: string[] = []
  for (const k of keys) {
    const v = e[k]
    if (Array.isArray(v)) for (const item of v) if (typeof item === 'string' && item.trim() && !out.includes(item.trim())) out.push(item.trim())
  }
  return out
}

function extraString(extra: unknown, key: string): string | null {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return null
  const v = (extra as Record<string, unknown>)[key]
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function sectionTitle(doc: PDFKit.PDFDocument, title: string, y: number) {
  doc.rect(M, y, W, 18).fill(BRAND.primary)
  doc.rect(M, y + 18, W, 1.5).fill(BRAND.medium)
  doc.font(FONT_BOLD).fontSize(9).fillColor(BRAND.white).text(title, M + 8, y + 5, { width: W - 16, lineBreak: false })
  return y + 24
}

function imageFrame(doc: PDFKit.PDFDocument, img: Buffer | null, x: number, y: number, w: number, h: number, caption: string) {
  doc.rect(x, y, w, h).fill(BRAND.pale)
  doc.rect(x, y, w, h).strokeColor(BRAND.border).lineWidth(0.6).stroke()
  if (img) {
    try {
      doc.image(img, x + 4, y + 4, { fit: [w - 8, h - 22], align: 'center', valign: 'center' })
    } catch {
      /* görsel çizilemezse boş çerçeve kalır */
    }
  } else {
    doc.font(FONT_REGULAR).fontSize(8).fillColor(BRAND.textMuted).text('Görsel yok', x, y + h / 2 - 10, { width: w, align: 'center' })
  }
  doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.primary).text(caption, x, y + h - 14, { width: w, align: 'center', lineBreak: false })
}

/** Başlıklı kutu: metin varsa yazar, yoksa elle doldurmak için yatay çizgiler çizer. */
function textBox(doc: PDFKit.PDFDocument, label: string, value: string | undefined, x: number, y: number, w: number, h: number) {
  doc.rect(x, y, w, h).strokeColor(BRAND.border).lineWidth(0.6).stroke()
  doc.rect(x, y, w, 15).fill(BRAND.light)
  doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.navy).text(label, x + 6, y + 4, { width: w - 12, lineBreak: false })
  const text = (value || '').trim()
  if (text) {
    doc.font(FONT_REGULAR).fontSize(8.5).fillColor(BRAND.text).text(text, x + 6, y + 20, { width: w - 12, height: h - 24, lineGap: 1.5, ellipsis: true })
  } else {
    doc.strokeColor('#c9d6e6').lineWidth(0.4)
    for (let ly = y + 32; ly < y + h - 6; ly += 15) doc.moveTo(x + 8, ly).lineTo(x + w - 8, ly).stroke()
  }
}

function field(doc: PDFKit.PDFDocument, label: string, value: string | undefined, x: number, y: number, w: number, h = 34) {
  doc.rect(x, y, w, h).strokeColor(BRAND.border).lineWidth(0.6).stroke()
  doc.font(FONT_REGULAR).fontSize(6.8).fillColor(BRAND.textMuted).text(label.toUpperCase(), x + 6, y + 4, { width: w - 12, lineBreak: false })
  const text = (value || '').trim()
  if (text) doc.font(FONT_BOLD).fontSize(10).fillColor(BRAND.navy).text(text, x + 6, y + 16, { width: w - 12, height: 14, ellipsis: true, lineBreak: false })
  else doc.moveTo(x + 6, y + h - 7).lineTo(x + w - 6, y + h - 7).strokeColor('#c9d6e6').lineWidth(0.4).stroke()
}

function qrBlock(doc: PDFKit.PDFDocument, png: Buffer | null, label: string, sub: string, x: number, y: number, size: number) {
  doc.rect(x, y, size + 10, size + 30).strokeColor(BRAND.border).lineWidth(0.6).stroke()
  if (png) doc.image(png, x + 5, y + 5, { width: size, height: size })
  else doc.font(FONT_REGULAR).fontSize(7).fillColor(BRAND.textMuted).text(sub, x + 5, y + size / 2, { width: size, align: 'center' })
  doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.navy).text(label, x, y + size + 8, { width: size + 10, align: 'center', lineBreak: false })
  if (png) doc.font(FONT_REGULAR).fontSize(6).fillColor(BRAND.textMuted).text(sub, x, y + size + 19, { width: size + 10, align: 'center', lineBreak: false })
}

export async function loadShowingReportProperty(id: string): Promise<ReportProperty | null> {
  return prisma.property.findFirst({
    where: { id },
    select: {
      id: true,
      title: true,
      type: true,
      propertyType: true,
      rooms: true,
      bedrooms: true,
      bathrooms: true,
      sqftGross: true,
      sqftNet: true,
      floor: true,
      totalFloors: true,
      buildingAge: true,
      heating: true,
      facade: true,
      address: true,
      neighborhood: true,
      district: true,
      city: true,
      price: true,
      currency: true,
      deedStatus: true,
      mainimage: true,
      promoVideo: true,
      publishOnWebsite: true,
      extra: true,
      images: { orderBy: { id: 'asc' }, select: { url: true } },
    },
  })
}

/** A4 tek sayfa "Gösterim Yorum Belgesi": başlık, adres, kat planı/görsel, özellikler, yorumlar, teklif ve QR kodlar. */
export async function generateShowingReportPdf(p: ReportProperty, input: ShowingReportInput): Promise<Buffer> {
  await ensurePdfkitAfmAssets()
  const PDFDocument = (await import('pdfkit')).default
  const fonts = resolveFontPaths()

  // Kapak fotoğrafı (ilanda seçilen); açılamazsa sıradaki fotoğraflar denenir.
  const photoRefs = [p.mainimage?.trim(), extraString(p.extra, 'coverPhotoName'), ...orderedPropertyImages(p.images, p.extra, p.mainimage).slice(0, 3)]
    .filter((r): r is string => !!r)
    .filter((r, i, all) => all.indexOf(r) === i)
  const loadCover = async () => {
    for (const ref of photoRefs) {
      const img = await loadMediaImage(ref, 1100)
      if (img) return img
    }
    return null
  }
  const floorPlanRef = extraString(p.extra, 'floorPlan')
  const listingUrl = p.publishOnWebsite ? websiteListingUrl(p.id) : null
  const videoUrl = promoVideoUrl(p.promoVideo)
  const [photo, floorPlan, listingQr, videoQr] = await Promise.all([
    loadCover(),
    loadMediaImage(floorPlanRef, 1300),
    qrPng(listingUrl),
    qrPng(videoUrl),
  ])

  const location = [p.address, p.neighborhood, p.district, p.city].filter(Boolean).join(', ') || 'Adres girilmedi'
  // Boş form önceden basılıp broşür olarak verilir: tarih elle yazılsın diye boş bırakılır.
  const showingDate = (input.showingDate || '').trim() || '..... / ..... / ..........'
  const listingNo = p.id.slice(-8).toUpperCase()

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 0, bottom: 0, left: M, right: M },
      bufferPages: true,
      font: fonts.regular,
      info: { Title: `Gösterim Yorum Belgesi - ${p.title}`, Author: PDF_COMPANY_NAME },
    })
    const chunks: Buffer[] = []
    doc.on('data', (c) => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
    registerPdfFonts(doc, fonts)

    drawHeader(doc, `İlan No: ${listingNo}   ·   Gösterim Tarihi: ${showingDate}   ·   Sayfa 1/2`)

    // ── Başlık + adres + fiyat
    let y = HEADER_H + 12
    const priceText = fmtMoney(p.price, p.currency)
    doc.font(FONT_BOLD).fontSize(10.5)
    const priceW = Math.min(170, doc.widthOfString(priceText) + 22)
    doc.font(FONT_BOLD).fontSize(14).fillColor(BRAND.navy).text(p.title, M, y, { width: W - priceW - 10, height: 34, ellipsis: true, lineGap: 1 })
    const titleBottom = Math.min(doc.y, y + 36)
    doc.roundedRect(M + W - priceW, y, priceW, 32, 4).fill(BRAND.primary)
    doc.font(FONT_BOLD).fontSize(6.8).fillColor('#c8d9ef').text('FİYAT', M + W - priceW, y + 5, { width: priceW, align: 'center', lineBreak: false, characterSpacing: 0.8 })
    doc.font(FONT_BOLD).fontSize(10.5).fillColor(BRAND.white).text(priceText, M + W - priceW, y + 15, { width: priceW, align: 'center', lineBreak: false })
    y = Math.max(titleBottom, y + 34) + 2
    doc.font(FONT_REGULAR).fontSize(8.5).fillColor(BRAND.textMuted).text(`Adres: ${location}`, M, y, { width: W, height: 12, ellipsis: true, lineBreak: false })
    y += 18

    // ── Kat planı veya görsel
    const imgH = 212
    if (floorPlan && photo) {
      const half = (W - 8) / 2
      imageFrame(doc, floorPlan, M, y, half, imgH, 'KAT PLANI')
      imageFrame(doc, photo, M + half + 8, y, half, imgH, 'İLAN GÖRSELİ')
    } else {
      imageFrame(doc, floorPlan || photo, M, y, W, imgH, floorPlan ? 'KAT PLANI' : 'İLAN GÖRSELİ')
    }
    y += imgH + 10

    // ── Evin özellikleri
    y = sectionTitle(doc, 'EVİN ÖZELLİKLERİ', y)
    const rooms = p.rooms || extraString(p.extra, 'rooms') || (p.bedrooms != null ? `${p.bedrooms} oda` : null)
    const specs: [string, string | null][] = [
      ['İlan Türü', TYPE_LABELS[p.type] || p.type],
      ['Gayrimenkul Tipi', p.propertyType],
      ['Oda Sayısı', rooms],
      ['Brüt m²', fmtNumber(p.sqftGross, ' m²')],
      ['Net m²', fmtNumber(p.sqftNet, ' m²')],
      ['Bulunduğu Kat', p.floor != null ? `${p.floor}${p.totalFloors != null ? ` / ${p.totalFloors}` : ''}` : null],
      ['Bina Yaşı', p.buildingAge != null ? String(p.buildingAge) : null],
      ['Banyo', p.bathrooms != null ? String(p.bathrooms) : null],
      ['Isıtma', p.heating],
      ['Cephe', p.facade],
      ['Tapu Durumu', p.deedStatus],
      ['Kullanım', extraString(p.extra, 'tenantStatus') === 'Kiracili' ? 'Kiracılı' : extraString(p.extra, 'tenantStatus') === 'Bos' ? 'Boş' : null],
    ]
    const shown = specs.filter((s): s is [string, string] => !!s[1])
    const cols = 4
    const cellW = W / cols
    const cellH = 26
    shown.forEach(([label, value], i) => {
      const cx = M + (i % cols) * cellW
      const cy = y + Math.floor(i / cols) * cellH
      if (Math.floor(i / cols) % 2 === 0) doc.rect(cx, cy, cellW, cellH).fill(BRAND.pale)
      doc.font(FONT_REGULAR).fontSize(6.8).fillColor(BRAND.textMuted).text(label, cx + 6, cy + 4, { width: cellW - 12, lineBreak: false })
      doc.font(FONT_BOLD).fontSize(8.5).fillColor(BRAND.text).text(value, cx + 6, cy + 13, { width: cellW - 12, height: 11, ellipsis: true, lineBreak: false })
    })
    y += Math.ceil(shown.length / cols) * cellH + 4
    const features = extraFeatureList(p.extra)
    if (features.length) {
      doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.primary).text('Öne çıkanlar: ', M, y, { continued: true, lineBreak: true })
      doc.font(FONT_REGULAR).fontSize(7.5).fillColor(BRAND.text).text(features.join(' · '), { width: W, height: 20, ellipsis: true, lineGap: 1 })
      y = Math.min(doc.y, y + 22) + 4
    }

    // ── Yorumlar / eksik yönler / müşteri / teklif / QR — kalan alana sığdırılır
    const qrSize = 70
    const bottomBlockH = qrSize + 30
    const fieldsH = 34
    y += 4
    y = sectionTitle(doc, 'GÖSTERİM DEĞERLENDİRMESİ', y)
    const boxH = Math.max(70, BOTTOM - y - fieldsH - bottomBlockH - 16)
    const halfW = (W - 8) / 2
    textBox(doc, 'MÜŞTERİ YORUMLARI', input.comments, M, y, halfW, boxH)
    textBox(doc, 'EKSİK / OLUMSUZ YÖNLER', input.weaknesses, M + halfW + 8, y, halfW, boxH)
    y += boxH + 8

    const fw = (W - 16) / 3
    field(doc, 'Ad Soyad', input.visitorName, M, y, fw, fieldsH)
    field(doc, 'Telefon', input.visitorPhone, M + fw + 8, y, fw, fieldsH)
    field(doc, 'Teklif Fiyatı', fmtOffer(input.offerPrice, input.offerCurrency), M + (fw + 8) * 2, y, fw, fieldsH)
    y += fieldsH + 8

    // ── En alt: imzalar + QR kodlar
    // QR'lar birbirinden uzak (sol ve sağ köşe) — yan yana olunca telefon yanlış kodu okuyabiliyor.
    const qrBox = qrSize + 10
    const qrX1 = M
    const qrX2 = M + W - qrBox
    qrBlock(doc, listingQr, 'İLANI İNCELE', listingUrl ? 'Web sitesindeki ilan' : 'Web sitesinde yayında değil', qrX1, y, qrSize)
    qrBlock(doc, videoQr, 'TANITIM VİDEOSU', videoUrl ? 'Videoyu izle' : 'Video yok', qrX2, y, qrSize)

    const sigLeft = qrX1 + qrBox + 12
    const sigW = (qrX2 - 12 - sigLeft - 8) / 2
    for (const [i, label, name] of [
      [0, 'MÜŞTERİ', input.visitorName],
      [1, 'EMLAK DANIŞMANI', input.advisorName],
    ] as const) {
      const sx = sigLeft + i * (sigW + 8)
      doc.rect(sx, y, sigW, bottomBlockH).strokeColor(BRAND.border).lineWidth(0.6).stroke()
      doc.font(FONT_BOLD).fontSize(7.5).fillColor(BRAND.navy).text(label, sx + 6, y + 6, { width: sigW - 12, lineBreak: false })
      if (name?.trim()) doc.font(FONT_REGULAR).fontSize(8.5).fillColor(BRAND.text).text(name.trim(), sx + 6, y + 19, { width: sigW - 12, lineBreak: false, ellipsis: true })
      doc.moveTo(sx + 8, y + bottomBlockH - 16).lineTo(sx + sigW - 8, y + bottomBlockH - 16).strokeColor('#c9d6e6').lineWidth(0.5).stroke()
      doc.font(FONT_REGULAR).fontSize(6.5).fillColor(BRAND.textMuted).text('İmza', sx, y + bottomBlockH - 12, { width: sigW, align: 'center', lineBreak: false })
    }

    // ── Arka sayfa: ödeme / vade, takas, notlar, form maddeleri
    doc.addPage({ size: 'A4', margins: { top: 0, bottom: 0, left: M, right: M } })
    drawHeader(doc, `İlan No: ${listingNo}   ·   ${p.title.length > 60 ? `${p.title.slice(0, 57)}…` : p.title}   ·   Sayfa 2/2`)
    drawBackPage(doc, input)

    drawPageFooters(doc, fonts)
    doc.end()
  })
}
