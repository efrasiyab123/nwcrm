/** ISO veya metin tarihi → DD.MM.YYYY */
export function formatTrDate(value: string | null | undefined): string {
  if (!value?.trim()) return '—'
  const s = value.trim()
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`
  const d = new Date(s)
  if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('tr-TR')
  return s
}
