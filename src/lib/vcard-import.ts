export type ParsedVcfEntry = {
  adSoyad: string
  telefon: string
  telefon2?: string
  email?: string
  firmaAdi?: string
  not?: string
}

export type ExistingCustomerMatch = {
  adSoyad: string
  telefon: string
}

export type VcfImportPreviewItem = {
  index: number
  adSoyad: string
  telefon: string
  telefon2?: string
  email?: string
  status: 'new' | 'duplicate' | 'invalid' | 'duplicate_in_file'
  reason?: string
  matchedCustomer?: ExistingCustomerMatch
}

export type VcfImportPreview = {
  total: number
  valid: number
  invalid: number
  duplicates: number
  duplicateInFile: number
  newCount: number
  items: VcfImportPreviewItem[]
}

function decodeQuotedPrintable(input: string): string {
  const cleaned = input.replace(/=\r?\n/g, '')
  const bytes: number[] = []
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i] === '=' && i + 2 < cleaned.length) {
      const hex = cleaned.slice(i + 1, i + 3)
      if (/^[0-9A-Fa-f]{2}$/.test(hex)) {
        bytes.push(parseInt(hex, 16))
        i += 2
        continue
      }
    }
    bytes.push(cleaned.charCodeAt(i))
  }
  try {
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes))
  } catch {
    return cleaned
  }
}

function decodeVcardValue(value: string, params: string[]): string {
  const encoding = params.find((p) => p.toUpperCase().startsWith('ENCODING='))?.split('=')[1]?.toUpperCase()
  const decoded = encoding === 'QUOTED-PRINTABLE' ? decodeQuotedPrintable(value) : value
  return decoded.replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').trim()
}

function isVcardPropertyLine(line: string): boolean {
  return /^[A-Z0-9-]+(?:;[^:]*?)?:/i.test(line)
}

function unfoldVcfLines(content: string): string[] {
  const raw = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const lines: string[] = []
  for (const line of raw) {
    if ((line.startsWith(' ') || line.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += line.slice(1)
      continue
    }
    if (lines.length > 0) {
      const prev = lines[lines.length - 1]
      const quotedPrintableContinuation =
        prev.endsWith('=') && !isVcardPropertyLine(line) && line.length > 0
      if (quotedPrintableContinuation) {
        lines[lines.length - 1] = (prev.endsWith('=') ? prev.slice(0, -1) : prev) + line
        continue
      }
    }
    lines.push(line)
  }
  return lines
}

function parsePropertyLine(line: string): { name: string; params: string[]; value: string } | null {
  const colonIdx = line.indexOf(':')
  if (colonIdx < 0) return null
  const left = line.slice(0, colonIdx)
  const value = line.slice(colonIdx + 1)
  const parts = left.split(';')
  return { name: parts[0].toUpperCase(), params: parts.slice(1), value }
}

function telPriority(params: string[]): number {
  const joined = params.join(';').toUpperCase()
  if (joined.includes('PREF')) return 0
  if (joined.includes('CELL')) return 1
  if (joined.includes('MOBILE') || joined.includes('MOBIL')) return 2
  if (joined.includes('X-MOBIL') || joined.includes('X-ANA')) return 3
  return 4
}

export function phoneDigits(phone: string): string {
  return String(phone || '').replace(/\D/g, '')
}

/** Türkiye numaralarını karşılaştırmak için 10 haneli anahtar (5XXXXXXXXX) */
export function phoneMatchKey(phone: string): string {
  const digits = phoneDigits(phone)
  if (!digits) return ''
  if (digits.startsWith('90') && digits.length >= 12) return digits.slice(-10)
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1)
  if (digits.length === 10) return digits
  if (digits.length > 10) return digits.slice(-10)
  return digits
}

export type ExistingPhoneIndex = Map<string, ExistingCustomerMatch>

export function buildExistingPhoneIndex(
  rows: { adSoyad: string; telefon: string; telefon2: string | null }[]
): ExistingPhoneIndex {
  const index: ExistingPhoneIndex = new Map()
  for (const row of rows) {
    for (const phone of [row.telefon, row.telefon2]) {
      if (!phone) continue
      const key = phoneMatchKey(phone)
      if (!key || index.has(key)) continue
      index.set(key, { adSoyad: row.adSoyad, telefon: phone })
    }
  }
  return index
}

export function findExistingByPhone(
  phone: string,
  index: ExistingPhoneIndex
): ExistingCustomerMatch | undefined {
  const key = phoneMatchKey(phone)
  if (!key) return undefined
  return index.get(key)
}

export function formatPhoneForDb(phone: string): string | null {
  const digits = phoneDigits(phone)
  if (!digits) return null
  if (digits.length < 10 || digits.length > 13) return null

  if (digits.startsWith('90') && digits.length === 12) return `0${digits.slice(2)}`
  if (digits.startsWith('0') && digits.length === 11) return digits
  if (digits.length === 10) return `0${digits}`

  return null
}

function buildNameFromN(value: string): string {
  const parts = value.split(';')
  const family = (parts[0] || '').trim()
  const given = (parts[1] || '').trim()
  const additional = (parts[2] || '').trim()
  return [given, additional, family].filter(Boolean).join(' ').trim()
}

function parseSingleVcard(block: string): ParsedVcfEntry | null {
  const lines = block.split('\n').map((l) => l.trim()).filter(Boolean)
  let fn = ''
  let n = ''
  let org = ''
  let note = ''
  const phones: { value: string; priority: number }[] = []
  let email = ''

  for (const line of lines) {
    const prop = parsePropertyLine(line)
    if (!prop || !prop.name) continue
    const decoded = decodeVcardValue(prop.value, prop.params)

    switch (prop.name) {
      case 'FN':
        fn = decoded
        break
      case 'N':
        n = decoded
        break
      case 'ORG':
        org = decoded
        break
      case 'NOTE':
        note = decoded
        break
      case 'EMAIL':
        if (!email) email = decoded
        break
      case 'TEL':
        phones.push({ value: decoded, priority: telPriority(prop.params) })
        break
      default:
        break
    }
  }

  const adSoyad = fn || buildNameFromN(n)
  phones.sort((a, b) => a.priority - b.priority)
  const telefon = phones[0]?.value || ''
  const telefon2 = phones[1]?.value

  if (!adSoyad && !telefon) return null

  return {
    adSoyad: adSoyad || 'İsimsiz Kişi',
    telefon,
    telefon2,
    email: email || undefined,
    firmaAdi: org || undefined,
    not: note || undefined,
  }
}

export function parseVcfContent(content: string): ParsedVcfEntry[] {
  const unfolded = unfoldVcfLines(content)
  const blocks: string[] = []
  let current: string[] = []
  let inCard = false

  for (const line of unfolded) {
    const upper = line.trim().toUpperCase()
    if (upper === 'BEGIN:VCARD') {
      inCard = true
      current = []
      continue
    }
    if (upper === 'END:VCARD') {
      if (inCard && current.length > 0) blocks.push(current.join('\n'))
      inCard = false
      current = []
      continue
    }
    if (inCard) current.push(line)
  }

  return blocks
    .map(parseSingleVcard)
    .filter((entry): entry is ParsedVcfEntry => entry !== null)
}

export function validateVcfEntry(entry: ParsedVcfEntry): { ok: true; telefon: string; telefon2?: string } | { ok: false; reason: string } {
  const name = entry.adSoyad.trim()
  if (!name || name.length < 2) {
    return { ok: false, reason: 'Geçersiz isim' }
  }
  const telefon = formatPhoneForDb(entry.telefon)
  if (!telefon) {
    return { ok: false, reason: 'Geçersiz telefon' }
  }
  const telefon2 = entry.telefon2 ? formatPhoneForDb(entry.telefon2) : undefined
  if (entry.telefon2 && !telefon2) {
    return { ok: false, reason: 'Geçersiz ikinci telefon' }
  }
  return { ok: true, telefon, telefon2: telefon2 || undefined }
}

export function buildImportPreview(
  entries: ParsedVcfEntry[],
  existingIndex: ExistingPhoneIndex
): VcfImportPreview {
  const seenInFile = new Set<string>()
  const items: VcfImportPreviewItem[] = []

  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index]
    const validated = validateVcfEntry(entry)
    if (!validated.ok) {
      items.push({
        index,
        adSoyad: entry.adSoyad,
        telefon: entry.telefon,
        telefon2: entry.telefon2,
        email: entry.email,
        status: 'invalid',
        reason: validated.reason,
      })
      continue
    }

    const matchKey = phoneMatchKey(validated.telefon)
    if (seenInFile.has(matchKey)) {
      items.push({
        index,
        adSoyad: entry.adSoyad,
        telefon: validated.telefon,
        telefon2: validated.telefon2,
        email: entry.email,
        status: 'duplicate_in_file',
        reason: 'Dosyada aynı telefon numarası tekrar ediyor',
      })
      continue
    }
    seenInFile.add(matchKey)

    const matchedCustomer = findExistingByPhone(validated.telefon, existingIndex)
    if (matchedCustomer) {
      items.push({
        index,
        adSoyad: entry.adSoyad,
        telefon: validated.telefon,
        telefon2: validated.telefon2,
        email: entry.email,
        status: 'duplicate',
        matchedCustomer,
        reason: `Bu numara CRM'de kayıtlı: ${matchedCustomer.adSoyad} (${matchedCustomer.telefon}) — eklenmedi`,
      })
      continue
    }

    items.push({
      index,
      adSoyad: entry.adSoyad,
      telefon: validated.telefon,
      telefon2: validated.telefon2,
      email: entry.email,
      status: 'new',
    })
  }

  return {
    total: entries.length,
    valid: items.filter((i) => i.status !== 'invalid').length,
    invalid: items.filter((i) => i.status === 'invalid').length,
    duplicates: items.filter((i) => i.status === 'duplicate').length,
    duplicateInFile: items.filter((i) => i.status === 'duplicate_in_file').length,
    newCount: items.filter((i) => i.status === 'new').length,
    items,
  }
}
