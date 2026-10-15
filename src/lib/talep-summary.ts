import type { TalepItem } from '@/app/(admin)/customers/add/types/talep'

// One-line description of a customer request, shared by the profile and reports.
const money = (value: string | null | undefined, currency = 'TRY') =>
  value ? `${value}${currency && currency !== 'TRY' ? ` ${currency}` : ' ₺'}` : ''

export function talepSummary(t: Partial<TalepItem>) {
  const place = [t.ilce || t.sehir, t.mahalle].filter(Boolean).join(' / ')
  const budget = t.butceMin || t.butceMax ? [money(t.butceMin, t.paraBirimi), money(t.butceMax, t.paraBirimi)].filter(Boolean).join(' – ') : ''
  return [[t.islemTipi, t.kategori].filter(Boolean).join(' '), place, budget, t.odaMin ? `${t.odaMin}+ oda` : ''].filter(Boolean).join(' · ')
}
