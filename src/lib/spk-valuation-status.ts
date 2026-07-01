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
  { value: 'DRAFT', label: 'Yeni' },
  { value: 'WAITING_INFO', label: 'Beklemede' },
  { value: 'IN_PROGRESS', label: 'Yapılıyor' },
  { value: 'COMPLETED', label: 'Tamamlandı' },
] as const

export type SpkWorkflowStatus = (typeof SPK_WORKFLOW_STATUSES)[number]['value']

export const SPK_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Yeni',
  REQUESTED: 'Yeni',
  ASSIGNED: 'Beklemede',
  IN_PROGRESS: 'Yapılıyor',
  WAITING_INFO: 'Beklemede',
  COMPLETED: 'Tamamlandı',
  REPORT_READY: 'Tamamlandı',
  DELIVERED: 'Tamamlandı',
  CANCELLED: 'İptal',
  ARCHIVED: 'Arşiv',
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

/** Eski kayıtları 4 ana duruma indirger (seçim kutusu için) */
export function normalizeWorkflowStatus(status: string): SpkWorkflowStatus {
  if (status === 'IN_PROGRESS') return 'IN_PROGRESS'
  if (status === 'WAITING_INFO' || status === 'ASSIGNED' || status === 'REQUESTED') {
    if (status === 'REQUESTED') return 'DRAFT'
    if (status === 'ASSIGNED') return 'WAITING_INFO'
    return 'WAITING_INFO'
  }
  if (status === 'COMPLETED' || status === 'REPORT_READY' || status === 'DELIVERED') return 'COMPLETED'
  return 'DRAFT'
}

export function workflowStatusBadgeBg(status: string): string {
  const w = normalizeWorkflowStatus(status)
  if (w === 'DRAFT') return 'secondary'
  if (w === 'WAITING_INFO') return 'warning'
  if (w === 'IN_PROGRESS') return 'info'
  if (w === 'COMPLETED') return 'success'
  if (status === 'ARCHIVED') return 'dark'
  if (status === 'CANCELLED') return 'danger'
  return 'secondary'
}
