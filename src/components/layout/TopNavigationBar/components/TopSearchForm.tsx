'use client'

import { FormEvent, useMemo, useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { MENU_ITEMS } from '@/assets/data/menu-items'

type MenuLink = { label: string; url: string }

function collectLinks() {
  const links: MenuLink[] = []
  for (const item of MENU_ITEMS) {
    if (item.url && item.label) {
      links.push({ label: item.label, url: item.url })
    }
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
  const [results, setResults] = useState<Array<{label:string;kind:string;url:string}>>([])
  useEffect(() => {
    const controller = new AbortController()
    const timer = setTimeout(() => { if(q.trim().length < 2) { setResults([]); return }
      fetch(`/api/crm/search?q=${encodeURIComponent(q)}`, {signal:controller.signal}).then(async r => r.ok ? r.json() : []).then(setResults).catch(() => {})
    }, 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [q])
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
          placeholder="Müşteri, mülk veya sayfa ara…"
          autoComplete="off"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {results.length > 0 && <div className="position-absolute bg-body border shadow rounded p-2 w-100" style={{zIndex:1050,maxHeight:350,overflowY:"auto"}}>{results.map(r => <Link key={r.url} className="d-block p-2 text-body border-bottom" href={r.url} onClick={() => {setQ('');setResults([])}}><small className="text-muted">{r.kind} · </small>{r.label}</Link>)}</div>}
        <IconifyIcon
          icon="ri:search-line"
          className="search-widget-icon"
          role="button"
          onClick={(e) => {
            e.preventDefault()
            const form = (e.currentTarget as Element).closest('form')
            form?.requestSubmit()
          }}
        />
      </div>
    </form>
  )
}
