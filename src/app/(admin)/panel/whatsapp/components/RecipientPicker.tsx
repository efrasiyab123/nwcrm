'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Badge, Button, Form, Table } from 'react-bootstrap'
import RecipientSegments, { type RecipientFilters } from './RecipientSegments'

export type RecipientItem = {
  id: string
  adSoyad: string
  telefon: string
  tip?: string | null
  durum?: string | null
  sehir?: string | null
  ilce?: string | null
}

type Props = {
  selected: RecipientItem[]
  filters: RecipientFilters
  onFiltersChange: (next: RecipientFilters) => void
  onSelect: (items: RecipientItem[]) => void
}

function mapCustomerRow(c: {
  id: string
  adSoyad: string
  telefon: string
  tip?: string | null
  durum?: string | null
  sehir?: string | null
  ilce?: string | null
}): RecipientItem {
  return {
    id: c.id,
    adSoyad: c.adSoyad,
    telefon: c.telefon,
    tip: c.tip,
    durum: c.durum,
    sehir: c.sehir,
    ilce: c.ilce,
  }
}

export default function RecipientPicker({ selected, filters, onFiltersChange, onSelect }: Props) {
  const [items, setItems] = useState<RecipientItem[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([key, value]) => {
        if (value && String(value).trim()) params.set(key, String(value).trim())
      })
      params.set('limit', '200')

      let rows: RecipientItem[] = []
      let count = 0

      const res = await fetch(`/api/whatsapp/recipients?${params.toString()}`, { cache: 'no-store' })
      if (res.ok) {
        const data = (await res.json()) as { items?: RecipientItem[]; pagination?: { total?: number } }
        rows = Array.isArray(data.items) ? data.items : []
        count = Number(data.pagination?.total || rows.length)
      } else {
        const fallback = await fetch('/api/customers', { cache: 'no-store' })
        if (!fallback.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string }
          throw new Error(err.error || `Liste alınamadı (${res.status})`)
        }
        const all = (await fallback.json()) as Array<{
          id: string
          adSoyad: string
          telefon: string
          tip?: string | null
          durum?: string | null
          sehir?: string | null
          ilce?: string | null
        }>
        const q = (filters.q || '').trim().toLowerCase()
        rows = (Array.isArray(all) ? all : [])
          .filter((c) => {
            if (filters.tip && c.tip !== filters.tip) return false
            if (filters.durum && c.durum !== filters.durum) return false
            if (filters.sehir && !String(c.sehir || '').toLowerCase().includes(filters.sehir.toLowerCase())) return false
            if (filters.ilce && !String(c.ilce || '').toLowerCase().includes(filters.ilce.toLowerCase())) return false
            if (!q) return true
            return (
              c.adSoyad.toLowerCase().includes(q) ||
              String(c.telefon || '').includes(q)
            )
          })
          .slice(0, 200)
          .map(mapCustomerRow)
        count = rows.length
      }

      setItems(rows)
      setTotal(count)
    } catch (e) {
      setItems([])
      setTotal(0)
      setError(e instanceof Error ? e.message : 'Müşteri listesi yüklenemedi')
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    const t = setTimeout(() => {
      load().catch(() => undefined)
    }, 300)
    return () => clearTimeout(t)
  }, [load])

  const selectedIds = useMemo(() => new Set(selected.map((item) => item.id)), [selected])

  const toggle = (item: RecipientItem) => {
    if (selectedIds.has(item.id)) {
      onSelect(selected.filter((x) => x.id !== item.id))
      return
    }
    onSelect([...selected, item])
  }

  const selectAllVisible = () => {
    const map = new Map(selected.map((x) => [x.id, x]))
    items.forEach((item) => map.set(item.id, item))
    onSelect(Array.from(map.values()))
  }

  const clearAll = () => onSelect([])

  return (
    <div>
      <RecipientSegments filters={filters} onChange={onFiltersChange} />
      {error && (
        <Alert variant="warning" className="py-2 small">
          {error}
        </Alert>
      )}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="small text-muted">
          {loading ? 'Yükleniyor...' : `${total} müşteri · ${selected.length} seçili`}
        </div>
        <div className="d-flex gap-2">
          <Button size="sm" variant="outline-secondary" onClick={() => load()}>
            Yenile
          </Button>
          <Button size="sm" variant="outline-primary" onClick={selectAllVisible} disabled={!items.length}>
            Listeyi seç
          </Button>
          <Button size="sm" variant="outline-secondary" onClick={clearAll} disabled={!selected.length}>
            Temizle
          </Button>
        </div>
      </div>
      <div className="table-responsive border rounded" style={{ maxHeight: 360 }}>
        <Table size="sm" hover className="mb-0">
          <thead className="sticky-top bg-white">
            <tr>
              <th style={{ width: 48 }} />
              <th>Ad Soyad</th>
              <th>Telefon</th>
              <th>Tip</th>
              <th>Lokasyon</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const isSelected = selectedIds.has(item.id)
              return (
                <tr
                  key={item.id}
                  role="button"
                  className={isSelected ? 'table-primary' : undefined}
                  style={{ cursor: 'pointer' }}
                  onClick={() => toggle(item)}
                >
                  <td onClick={(e) => e.stopPropagation()}>
                    <Form.Check
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggle(item)}
                      aria-label={`${item.adSoyad} seç`}
                    />
                  </td>
                  <td className="fw-medium">{item.adSoyad}</td>
                  <td>{item.telefon}</td>
                  <td className="small">{item.tip || '-'}</td>
                  <td className="small text-muted">
                    {[item.sehir, item.ilce].filter(Boolean).join(' / ') || '-'}
                  </td>
                </tr>
              )
            })}
            {!loading && !items.length && !error && (
              <tr>
                <td colSpan={5} className="text-muted text-center py-4">
                  Müşteri bulunamadı. Filtreleri gevşetin veya Yenile&apos;ye basın.
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>
      {selected.length > 0 && (
        <div className="d-flex flex-wrap gap-1 mt-2">
          {selected.slice(0, 12).map((item) => (
            <Badge key={item.id} bg="primary" className="d-inline-flex align-items-center gap-1">
              {item.adSoyad}
              <button
                type="button"
                className="btn-close btn-close-white"
                style={{ fontSize: '0.55rem' }}
                aria-label="Kaldır"
                onClick={() => toggle(item)}
              />
            </Badge>
          ))}
          {selected.length > 12 && <Badge bg="secondary">+{selected.length - 12} kişi daha</Badge>}
        </div>
      )}
    </div>
  )
}
