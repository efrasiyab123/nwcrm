/** Türkçe binlik ayraçlı sayı girişi (ör. 1.250.000) */

export function formatTrIntegerInput(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('tr-TR')
}

/** Ondalıklı alanlar için (ör. 120,5 m²) */
export function formatTrDecimalInput(raw: string): string {
  const cleaned = raw.replace(/[^\d,]/g, '')
  if (!cleaned) return ''
  const [intPart, ...rest] = cleaned.split(',')
  const digits = intPart.replace(/\D/g, '')
  if (!digits && !rest.length) return ''
  const formattedInt = digits ? Number(digits).toLocaleString('tr-TR') : ''
  const frac = rest.join('').replace(/\D/g, '').slice(0, 4)
  if (!frac) return formattedInt
  return `${formattedInt},${frac}`
}

export function parseTrIntegerInput(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, '')
  if (!digits) return null
  const n = Number(digits)
  return Number.isFinite(n) ? n : null
}

export function parseTrDecimalInput(formatted: string): number | null {
  const trimmed = formatted.trim()
  if (!trimmed) return null
  const normalized = trimmed.replace(/\./g, '').replace(',', '.')
  const n = Number(normalized)
  return Number.isFinite(n) ? n : null
}

export function formatTrNumberDisplay(n: number | null | undefined, decimals = 0): string {
  if (n == null || Number.isNaN(n)) return ''
  return n.toLocaleString('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}
