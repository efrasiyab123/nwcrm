import type { StoredTask } from './task-store'
export const REMINDER_MINUTES = [5, 15, 30, 60] as const
export type DueReminder = { key: string; taskId: string; title: string; dueDate: string; stage: 'soon' | 'due'; url: string }
export function dueReminders(tasks: StoredTask[], userId: string, minutes: number, now = Date.now()): DueReminder[] {
  return tasks
    .flatMap<DueReminder>((t) => {
      if (t.status === 'DONE' || t.status === 'ARCHIVED' || !t.dueDate) return []
      const assigned = new Set([...(t.assigneeUserIds || []), t.assigneeUserId].filter(Boolean))
      if (!assigned.has(userId)) return []
      // A date without a time is an all-day task, not a midnight appointment.
      if (!t.dueDate.includes('T')) return []
      const due = Date.parse(t.dueDate),
        delta = due - now
      if (!Number.isFinite(due) || delta > minutes * 60000 || delta < -15 * 60000) return []
      const stage = delta > 0 ? 'soon' : 'due'
      const date = new Date(due).toISOString()
      return [
        {
          key: `${userId}:${t.id}:${date}:${stage}`,
          taskId: t.id,
          title: t.title,
          dueDate: date,
          stage,
          url: `/pages/calendar?task=${encodeURIComponent(t.id)}`,
        },
      ]
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}
export function validatePushSubscription(value: unknown) {
  if (!value || typeof value !== 'object') throw new Error('Bildirim aboneliği gerekli.')
  const v = value as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  if (typeof v.endpoint !== 'string' || v.endpoint.length > 4096) throw new Error('Geçersiz bildirim adresi.')
  const url = new URL(v.endpoint)
  const host = url.hostname.toLowerCase()
  const allowed =
    host === 'fcm.googleapis.com' ||
    host === 'updates.push.services.mozilla.com' ||
    host.endsWith('.push.services.mozilla.com') ||
    host === 'web.push.apple.com' ||
    host.endsWith('.notify.windows.com')
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || !allowed)
    throw new Error('Desteklenmeyen bildirim sağlayıcısı.')
  const p = v.keys?.p256dh,
    a = v.keys?.auth
  if (
    typeof p !== 'string' ||
    typeof a !== 'string' ||
    !/^[A-Za-z0-9_-]+$/.test(p) ||
    !/^[A-Za-z0-9_-]+$/.test(a) ||
    Buffer.from(p, 'base64url').length !== 65 ||
    Buffer.from(a, 'base64url').length !== 16
  )
    throw new Error('Geçersiz bildirim anahtarları.')
  return { endpoint: url.href, p256dh: p, auth: a }
}
