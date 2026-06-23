export const SPK_VALUATION_STATUSES = [
  'DRAFT',
  'REQUESTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_INFO',
  'COMPLETED',
  'REPORT_READY',
  'DELIVERED',
  'CANCELLED',
  'ARCHIVED',
] as const

export type SpkValuationStatus = (typeof SPK_VALUATION_STATUSES)[number]

export const SPK_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep',
  ASSIGNED: 'Atandı',
  IN_PROGRESS: 'Süreçte',
  WAITING_INFO: 'Bilgi bekleniyor',
  COMPLETED: 'Tamamlandı',
  REPORT_READY: 'Rapor hazır',
  DELIVERED: 'Teslim',
  CANCELLED: 'İptal',
  ARCHIVED: 'Arşiv',
}

export const SPK_ACTIVE_STATUSES = ['DRAFT', 'REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_INFO'] as const
export const SPK_DONE_STATUSES = ['COMPLETED', 'REPORT_READY', 'DELIVERED'] as const

export function isSpkValuationStatus(value: string): value is SpkValuationStatus {
  return (SPK_VALUATION_STATUSES as readonly string[]).includes(value)
}
