'use client'
import { useRef, useState, type ReactNode } from 'react'
import { normalizeDashboardLayout, moveDashboardWidget, type DashboardLayout } from '@/lib/dashboard-layout'
import styles from './PersonalDashboard.module.css'
export type DashboardWidget = { id: string; title: string; subtitle?: string; compact?: boolean; accent?: string; content: ReactNode }
export default function PersonalDashboard({ widgets, initialLayout }: { widgets: DashboardWidget[]; initialLayout: DashboardLayout }) {
  const pointer = useRef<{ id: string; x: number; y: number; target: string | null } | null>(null)
  const [saved, setSaved] = useState(initialLayout)
  const [layout, setLayout] = useState(initialLayout)
  const [editing, setEditing] = useState(false)
  const [dragging, setDragging] = useState<string | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const ordered = layout.order.flatMap((id) => widgets.find((w) => w.id === id) || [])
  const visible = ordered.filter((w) => !layout.hidden.includes(w.id))
  const move = (id: string, direction: number) => {
    const i = visible.findIndex((w) => w.id === id),
      next = visible[i + direction]
    if (next) setLayout((l) => ({ ...l, order: moveDashboardWidget(l.order, id, next.id) }))
  }
  async function save() {
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/profile/dashboard', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(layout),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setSaved(data)
      setLayout(data)
      setEditing(false)
      setMessage('Ana sayfa düzenin hesabına kaydedildi.')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Kaydedilemedi.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <div className={styles.toolbar}>
        <div>
          <strong>Genel bakış</strong>
          <div className="text-muted small">İş akışına göre kişiselleştirilmiş ofis panelin.</div>
        </div>
        <div className="d-flex flex-wrap gap-2">
          {editing ? (
            <>
              <button className="btn btn-outline-secondary btn-sm" disabled={saving} onClick={() => setLayout(normalizeDashboardLayout(null))}>
                Varsayılan düzen
              </button>
              <button
                className="btn btn-outline-secondary btn-sm"
                disabled={saving}
                onClick={() => {
                  setLayout(saved)
                  setEditing(false)
                  setDragging(null)
                  setTarget(null)
                }}>
                Vazgeç
              </button>
              <button className="btn btn-primary btn-sm" disabled={saving} onClick={save}>
                {saving ? 'Kaydediliyor…' : 'Düzeni Kaydet'}
              </button>
            </>
          ) : (
            <button
              className="btn btn-outline-primary"
              onClick={() => {
                setEditing(true)
                setMessage('')
              }}>
              Ana Sayfamı Düzenle
            </button>
          )}
        </div>
      </div>
      {message && (
        <p role="status" className="alert alert-info py-2">
          {message}
        </p>
      )}
      {editing && (
        <fieldset disabled={saving} className={styles.options}>
          <legend>Kutularım</legend>
          <p className="small text-muted">Başlıktaki tutamaktan sürükle. Telefonda veya klavyeyle taşımak için okları kullan.</p>
          <div className="d-flex flex-wrap gap-3">
            {ordered.map((w) => (
              <label key={w.id} className="d-flex gap-2 align-items-center">
                <input
                  type="checkbox"
                  checked={!layout.hidden.includes(w.id)}
                  onChange={(e) =>
                    setLayout((l) => ({ ...l, hidden: e.target.checked ? l.hidden.filter((id) => id !== w.id) : [...l.hidden, w.id] }))
                  }
                />
                {w.title}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className={styles.grid}>
        {visible.map((w, i) => (
          <section
            key={w.id}
            data-widget={w.id}
            aria-label={w.title}
            className={`${styles.widget} ${w.compact ? styles.compact : ''} ${layout.wide.includes(w.id) ? styles.wide : ''} ${target === w.id ? styles.drop : ''} ${dragging === w.id ? styles.dragging : ''}`}>
            <div className={styles.header}>
              <div className="d-flex align-items-center gap-2">
                {editing && (
                  <button
                    type="button"
                    className={styles.grip}
                    aria-label={`${w.title} kutusunu sürükle`}
                    disabled={saving}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return
                      e.preventDefault()
                      e.currentTarget.setPointerCapture(e.pointerId)
                      pointer.current = { id: w.id, x: e.clientX, y: e.clientY, target: null }
                    }}
                    onPointerMove={(e) => {
                      const p = pointer.current
                      if (!p || Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return
                      setDragging(p.id)
                      p.target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-widget]')?.dataset.widget || null
                      setTarget(p.target)
                    }}
                    onPointerUp={() => {
                      const p = pointer.current
                      if (p?.target) setLayout((l) => ({ ...l, order: moveDashboardWidget(l.order, p.id, p.target!) }))
                      pointer.current = null
                      setDragging(null)
                      setTarget(null)
                    }}
                    onPointerCancel={() => {
                      pointer.current = null
                      setDragging(null)
                      setTarget(null)
                    }}>
                    ⠿
                  </button>
                )}
                <h3>{w.title}</h3>
              </div>
              {editing && (
                <div className={styles.controls}>
                  <button disabled={saving || i === 0} aria-label={`${w.title} kutusunu önceye taşı`} onClick={() => move(w.id, -1)}>
                    ←
                  </button>
                  <button disabled={saving || i === visible.length - 1} aria-label={`${w.title} kutusunu sonraya taşı`} onClick={() => move(w.id, 1)}>
                    →
                  </button>
                  {!w.compact && (
                    <button
                      disabled={saving}
                      aria-label={`${w.title} genişliğini değiştir`}
                      onClick={() =>
                        setLayout((l) => ({ ...l, wide: l.wide.includes(w.id) ? l.wide.filter((id) => id !== w.id) : [...l.wide, w.id] }))
                      }>
                      {layout.wide.includes(w.id) ? 'Daralt' : 'Genişlet'}
                    </button>
                  )}
                </div>
              )}
            </div>
            {w.subtitle && <p className={styles.subtitle}>{w.subtitle}</p>}
            {w.content}
          </section>
        ))}
      </div>
      {!visible.length && <div className="alert alert-info">Gösterilecek kutu seçmedin. Ana Sayfamı Düzenle bölümünden kutu ekleyebilirsin.</div>}
    </>
  )
}
