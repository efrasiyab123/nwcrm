export const DEAL_STAGES = {
  NEW: 'Yeni talep',
  CONTACTED: 'İletişimde',
  VIEWING: 'Gösterim',
  OFFER: 'Teklif / pazarlık',
  DEPOSIT: 'Kapora',
  DEED: 'Tapu',
  WON: 'Tamamlandı',
  LOST: 'Kaybedildi',
} as const
export function money(value: unknown): number {
  if ((typeof value !== 'string' && typeof value !== 'number') || String(value).trim() === '') throw new Error('Tutar gerekli')
  const number = Number(value)
  if (!Number.isFinite(number) || number < 0 || number > 1e12 || Math.abs(number * 100 - Math.round(number * 100)) > 0.001)
    throw new Error('Tutar pozitif olmalı ve en fazla iki ondalık içermeli')
  return Math.round(number * 100) / 100
}
export function commissionSplit(total: unknown, advisor: unknown) {
  const commissionTotal = money(total),
    advisorShare = money(advisor)
  if (advisorShare > commissionTotal) throw new Error('Danışman payı toplam komisyonu aşamaz')
  return { commissionTotal, advisorShare, companyShare: (Math.round(commissionTotal * 100) - Math.round(advisorShare * 100)) / 100 }
}
export function normalizedPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  return digits.length === 10 ? '90' + digits : digits.length === 11 && digits.startsWith('0') ? '9' + digits : digits
}
