'use client'

import { FormEvent, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { MENU_ITEMS } from '@/assets/data/menu-items'

type MenuLink = { label: string; url: string }

function collectLinks() {
  const links: MenuLink[] = []
  for (const item of MENU_ITEMS) {
    if (!item.children) continue
    for (const child of item.children) {
      if (child.url && child.label) {
        links.push({ label: String(child.label), url: String(child.url) })
      }
    }
  }
  return links
}

export default function TopSearchForm() {
  const router = useRouter()
  const [q, setQ] = useState('')
  const links = useMemo(() => collectLinks(), [])

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const query = q.trim().toLowerCase()
    if (!query) return
    const matched = links.find((l) => l.label.toLowerCase().includes(query))
    if (matched) {
      router.push(matched.url)
      return
    }
    router.push(`/property/grid?search=${encodeURIComponent(q.trim())}`)
  }

  return (
    <form className="app-search app-search-fixed d-none d-md-block me-auto" onSubmit={onSubmit}>
      <div className="position-relative">
        <input
          type="search"
          className="form-control border-0"
          placeholder="Sayfa veya modul ara..."
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <IconifyIcon
          icon="ri:search-line"
          className="search-widget-icon"
          role="button"
          onClick={(e) => {
            e.preventDefault()
            const form = (e.currentTarget as HTMLElement).closest('form')
            form?.requestSubmit()
          }}
        />
      </div>
    </form>
  )
}
