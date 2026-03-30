'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const STORAGE_KEY = 'site-analytics-session-id'

function getSessionId() {
  if (typeof window === 'undefined') return ''
  const existing = localStorage.getItem(STORAGE_KEY)
  if (existing) return existing
  const next = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  localStorage.setItem(STORAGE_KEY, next)
  return next
}

export default function SiteVisitTracker() {
  const pathname = usePathname()

  useEffect(() => {
    const sessionId = getSessionId()
    if (!sessionId || !pathname) return

    fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: pathname,
        referrer: document.referrer || '',
        sessionId,
      }),
    }).catch(() => undefined)
  }, [pathname])

  return null
}
