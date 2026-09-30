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

/** Liste ve düzenleyicide seçilebilir iş akışı durumları */
export const SPK_WORKFLOW_STATUSES = [
  { value: 'DRAFT', label: 'Taslak' },
  { value: 'REQUESTED', label: 'Talep alındı' },
  { value: 'ASSIGNED', label: 'Randevu / personel atandı' },
  { value: 'IN_PROGRESS', label: 'Saha incelemesi' },
  { value: 'WAITING_INFO', label: 'Bilgi bekleniyor' },
  { value: 'REPORT_READY', label: 'Rapor hazır' },
  { value: 'COMPLETED', label: 'Tamamlandı' },
  { value: 'DELIVERED', label: 'Teslim edildi' },
] as const

export type SpkWorkflowStatus = (typeof SPK_WORKFLOW_STATUSES)[number]['value']

export const SPK_STATUS_LABELS: Record<string, string> = {
  ...Object.fromEntries(SPK_WORKFLOW_STATUSES.map(s => [s.value, s.label])), CANCELLED: 'İptal', ARCHIVED: 'Arşiv',
}

export const SPK_ACTIVE_STATUSES = [
  'DRAFT',
  'REQUESTED',
  'ASSIGNED',
  'IN_PROGRESS',
  'WAITING_INFO',
] as const

export const SPK_DONE_STATUSES = ['COMPLETED', 'REPORT_READY', 'DELIVERED'] as const

export function isSpkValuationStatus(value: string): value is SpkValuationStatus {
  return (SPK_VALUATION_STATUSES as readonly string[]).includes(value)
}

export function isSpkWorkflowStatus(value: string): value is SpkWorkflowStatus {
  return SPK_WORKFLOW_STATUSES.some((s) => s.value === value)
}

/** Preserve workflow stages when opening an existing record. */
export function normalizeWorkflowStatus(status: string): SpkWorkflowStatus {
  return isSpkWorkflowStatus(status) ? status : 'DRAFT'
}
export function workflowStatusBadgeBg(status: string): string {
  if (status === 'ARCHIVED') return 'dark'
  if (status === 'CANCELLED') return 'danger'
  if (['COMPLETED','REPORT_READY','DELIVERED'].includes(status)) return 'success'
  if (status === 'WAITING_INFO') return 'warning'
  if (['ASSIGNED','IN_PROGRESS'].includes(status)) return 'info'
  return 'secondary'
}
