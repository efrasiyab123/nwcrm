'use client'
export async function withReminderTimeout<T>(operation: Promise<T>, message: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), 20000)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
export async function disableDeviceReminders() {
  if (!('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration('/crm-reminders-sw.js')
  if (!registration) return
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return
  // Unsubscribe locally even if the session has expired; push service then returns 410.
  const response = await fetch('/api/reminders/push', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => null)
  const removed = await subscription.unsubscribe()
  if (!removed && !response?.ok) throw new Error('Bildirim aboneliği kapatılamadı. Tarayıcının site izinlerinden bildirimleri kapatabilirsiniz.')
}
