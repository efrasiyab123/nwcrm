/** Müşteri dışa aktarım — tablo (Excel) ve rehber (VCF); talepler dahil değil */

import JSZip from 'jszip'
import * as XLSX from 'xlsx'

export type CustomerExportRow = {
  adSoyad: string
  firmaAdi: string | null
  tip: string | null
  durum: string | null
  telefon: string
  telefon2: string | null
  email: string
  ulke: string | null
  sehir: string | null
  ilce: string | null
  mahalle: string | null
  adres: string | null
  kaynak: string | null
  createdAt: Date
}

const TABLE_HEADERS = [
  'İsim',
  'Şirket',
  'Müşteri başlığı',
  'Telefon',
  'Telefon 2',
  'E-posta',
  'Tip',
  'Durum',
  'Ülke',
  'Şehir',
  'İlçe',
  'Mahalle',
  'Adres',
  'Kaynak',
  'Kayıt Tarihi',
] as const

function text(value: string | null | undefined): string {
  return (value ?? '').trim()
}

/** Yerel 10 haneyi +90 537 436 17 86 formatına çevirir */
function toSpacedTrPhone(local10: string): string {
  return `+90 ${local10.slice(0, 3)} ${local10.slice(3, 6)} ${local10.slice(6, 8)} ${local10.slice(8, 10)}`
}

/** Excel/VCF için TR numarayı +90 537 436 17 86 formatına çevirir */
function formatPhoneForExport(value: string | null | undefined): string {
  const raw = (value ?? '').trim()
  if (!raw) return ''

  const digits = raw.replace(/\D/g, '')
  if (!digits) return raw

  let local10 = ''
  // 905374361786
  if (digits.startsWith('90') && digits.length === 12) local10 = digits.slice(2)
  // 05374361786
  else if (digits.startsWith('0') && digits.length === 11) local10 = digits.slice(1)
  // 5374361786
  else if (digits.length === 10) local10 = digits
  // 95374361786 (+9 var, 0 eksik)
  else if (digits.startsWith('9') && !digits.startsWith('90') && digits.length === 11) {
    local10 = digits.slice(1)
  }

  if (local10.length === 10) return toSpacedTrPhone(local10)

  // Diğer uluslararası numaralar: başına + koy
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`

  return raw
}

function rowToCells(r: CustomerExportRow): string[] {
  const isim = text(r.adSoyad)
  const sirket = text(r.firmaAdi)
  return [
    isim,
    sirket,
    // Kommo lead import için zorunlu; isim yoksa şirket kullanılır
    isim || sirket,
    formatPhoneForExport(r.telefon),
    formatPhoneForExport(r.telefon2),
    text(r.email),
    text(r.tip),
    text(r.durum),
    text(r.ulke),
    text(r.sehir),
    text(r.ilce),
    text(r.mahalle),
    text(r.adres),
    text(r.kaynak),
    new Date(r.createdAt).toLocaleDateString('tr-TR'),
  ]
}

function chunkRows<T>(rows: T[], size: number): T[][] {
  const chunks: T[][] = []
  for (let i = 0; i < rows.length; i += size) chunks.push(rows.slice(i, i + size))
  return chunks
}

/** Parçalı Excel — her dosyada en fazla batchSize kayıt, hepsi tek ZIP içinde */
export async function customersToXlsxZip(rows: CustomerExportRow[], batchSize: number): Promise<Buffer> {
  const chunks = chunkRows(rows, batchSize)
  const zip = new JSZip()
  const pad = String(chunks.length).length

  chunks.forEach((chunk, index) => {
    const part = String(index + 1).padStart(pad, '0')
    const buffer = customersToXlsx(chunk)
    zip.file(`musteriler-${part}-${chunk.length}.xlsx`, buffer)
  })

  return Buffer.from(
    await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } })
  )
}

/** Gerçek Excel (.xlsx) dosyası */
export function customersToXlsx(rows: CustomerExportRow[]): Buffer {
  const sheetData = [TABLE_HEADERS as unknown as string[], ...rows.map(rowToCells)]
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData)

  worksheet['!cols'] = [
    { wch: 28 }, // İsim
    { wch: 22 }, // Şirket
    { wch: 28 }, // Müşteri başlığı
    { wch: 18 }, // Telefon
    { wch: 18 }, // Telefon 2
    { wch: 28 }, // E-posta
    { wch: 10 }, // Tip
    { wch: 10 }, // Durum
    { wch: 12 }, // Ülke
    { wch: 14 }, // Şehir
    { wch: 14 }, // İlçe
    { wch: 16 }, // Mahalle
    { wch: 32 }, // Adres
    { wch: 14 }, // Kaynak
    { wch: 14 }, // Kayıt Tarihi
  ]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Müşteriler')
  const out = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer
  return Buffer.isBuffer(out) ? out : Buffer.from(out)
}

function vcfEscape(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

function splitName(fullName: string): { family: string; given: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { family: '', given: '' }
  if (parts.length === 1) return { family: parts[0], given: '' }
  return { family: parts[parts.length - 1], given: parts.slice(0, -1).join(' ') }
}

/** Telefon rehberi için vCard 3.0 */
export function customersToVcf(rows: CustomerExportRow[]): string {
  const cards = rows.map((r) => {
    const name = (r.adSoyad || '').trim() || 'İsimsiz'
    const { family, given } = splitName(name)
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${vcfEscape(name)}`,
      `N:${vcfEscape(family)};${vcfEscape(given)};;;`,
    ]
    if (r.firmaAdi?.trim()) lines.push(`ORG:${vcfEscape(r.firmaAdi.trim())}`)
    const telefon = formatPhoneForExport(r.telefon)
    const telefon2 = formatPhoneForExport(r.telefon2)
    if (telefon) lines.push(`TEL;TYPE=CELL:${vcfEscape(telefon)}`)
    if (telefon2) lines.push(`TEL;TYPE=HOME:${vcfEscape(telefon2)}`)
    if (r.email?.trim()) lines.push(`EMAIL;TYPE=INTERNET:${vcfEscape(r.email.trim())}`)

    const street = [r.adres, r.mahalle].filter((x) => x?.trim()).join(', ')
    if (street || r.ilce || r.sehir || r.ulke) {
      lines.push(
        `ADR;TYPE=HOME:;;${vcfEscape(street)};${vcfEscape(r.ilce ?? '')};${vcfEscape(r.sehir ?? '')};;${vcfEscape(r.ulke ?? '')}`
      )
    }

    lines.push('END:VCARD')
    return lines.join('\r\n')
  })
  return cards.join('\r\n')
}
