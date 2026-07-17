/** Müşteri dışa aktarım — tablo (CSV) ve rehber (VCF); talepler dahil değil */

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

const CSV_HEADERS = [
  'Ad Soyad',
  'Firma',
  'Tip',
  'Durum',
  'Telefon',
  'Telefon 2',
  'E-posta',
  'Ülke',
  'Şehir',
  'İlçe',
  'Mahalle',
  'Adres',
  'Kaynak',
  'Kayıt Tarihi',
] as const

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function cell(value: string | null | undefined): string {
  return csvEscape((value ?? '').trim())
}

/** Excel uyumlu UTF-8 CSV (BOM + ; ayırıcı) */
export function customersToCsv(rows: CustomerExportRow[]): string {
  const lines = [
    CSV_HEADERS.join(';'),
    ...rows.map((r) =>
      [
        cell(r.adSoyad),
        cell(r.firmaAdi),
        cell(r.tip),
        cell(r.durum),
        cell(r.telefon),
        cell(r.telefon2),
        cell(r.email),
        cell(r.ulke),
        cell(r.sehir),
        cell(r.ilce),
        cell(r.mahalle),
        cell(r.adres),
        cell(r.kaynak),
        cell(new Date(r.createdAt).toLocaleDateString('tr-TR')),
      ].join(';')
    ),
  ]
  return `\uFEFF${lines.join('\r\n')}`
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
    if (r.telefon?.trim()) lines.push(`TEL;TYPE=CELL:${vcfEscape(r.telefon.trim())}`)
    if (r.telefon2?.trim()) lines.push(`TEL;TYPE=HOME:${vcfEscape(r.telefon2.trim())}`)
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
