/** Canonical values keep a decimal point; only the input display uses Turkish separators. */
export function formatContractAmount(value: string) {
  if (!value) return ''
  const [whole, fraction] = value.split('.')
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (fraction !== undefined ? `,${fraction}` : '')
}
export function parseContractAmount(value: string) {
  const cleaned = value.replace(/[^\d,]/g, '')
  const [whole, ...fractions] = cleaned.split(',')
  return whole.replace(/^0+(?=\d)/, '') + (fractions.length ? `.${fractions.join('').slice(0, 2)}` : '')
}
export type ContractCustomer = { id: string; adSoyad: string; firmaAdi?: string | null; tcNo?: string | null; vergiNo?: string | null; telefon?: string | null; email?: string | null; adres?: string | null; mahalle?: string | null; ilce?: string | null; sehir?: string | null }
export function customerContractParty(c: ContractCustomer, individual = false) {
  return { name: (individual ? c.adSoyad : c.firmaAdi || c.adSoyad).slice(0, individual ? 100 : 120), tc: (individual ? c.tcNo || '' : c.firmaAdi ? c.vergiNo || c.tcNo || '' : c.tcNo || c.vergiNo || '').replace(/\D/g, ''), address: [c.adres, c.mahalle, c.ilce, c.sehir, c.telefon, c.email].filter(Boolean).join(', ').slice(0, 500) }
}
