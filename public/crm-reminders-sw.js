// This worker only handles notifications; it never caches CRM pages or data.
self.addEventListener('push', (event) => {
  event.waitUntil(
    (async () => {
      let message = {}
      try {
        message = event.data ? event.data.json() : {}
      } catch {}
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const url = typeof message.url === 'string' && message.url.startsWith('/pages/calendar?task=') ? message.url : '/pages/calendar'
      await self.registration.showNotification(message.title || 'CRM hatırlatması', {
        body: message.body || 'Takviminizi kontrol edin.',
        tag: message.tag || 'crm-reminder',
        data: { url },
        silent: windows.some((w) => w.visibilityState === 'visible'),
      })
      windows.forEach((w) => w.postMessage({ type: 'CRM_REMINDER' }))
    })(),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const candidate = new URL(event.notification.data?.url || '/pages/calendar', self.location.origin)
      const url = candidate.origin === self.location.origin ? candidate.href : new URL('/pages/calendar', self.location.origin).href
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          await client.navigate(url)
          await client.focus()
          return
        }
      }
      await self.clients.openWindow(url)
    })(),
  )
})
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))
