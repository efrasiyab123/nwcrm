'use client'

import {
  SPK_ACTIVE_STATUSES,
  SPK_DONE_STATUSES,
  SPK_STATUS_LABELS,
  SPK_WORKFLOW_STATUSES,
  normalizeWorkflowStatus,
  workflowStatusBadgeBg,
} from '@/lib/spk-valuation-status'

export function confirmDeleteReport(title: string): boolean {
  if (!window.confirm(`"${title}" raporunu silmek istediğinize emin misiniz?`)) return false
  if (
    !window.confirm(
      'SON UYARI: Bu rapor, PDF dosyaları ve yüklenen tüm belgeler kalıcı olarak silinecek. Bu işlem geri alınamaz.\n\nSilmek için Tamam\'a basın.'
    )
  ) {
    return false
  }
  return true
}

export {
  SPK_ACTIVE_STATUSES,
  SPK_DONE_STATUSES,
  SPK_STATUS_LABELS,
  SPK_WORKFLOW_STATUSES,
  normalizeWorkflowStatus,
  workflowStatusBadgeBg,
}
