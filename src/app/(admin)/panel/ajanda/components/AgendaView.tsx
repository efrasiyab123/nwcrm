'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge, Button, Card, CardBody, Col, Form, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import RichEditor from './RichEditor'

type NoteSummary = { date: string; preview: string; updatedAt: string }
type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error'

const pad = (n: number) => String(n).padStart(2, '0')
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (k: string, n: number) => {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return toKey(d)
}
const longDate = (k: string) =>
  fromKey(k).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })
const monthTitle = (d: Date) => d.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' })
const WEEK_DAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz']

/** Zengin editörden önce yazılmış düz metin notları HTML'e çevirir */
const toHtml = (text: string) => {
  if (!text || /<\/?[a-z][\s\S]*>/i.test(text)) return text
  const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return esc
    .split('\n')
    .map((l) => `<div>${l || '<br>'}</div>`)
    .join('')
}

const AgendaView = () => {
  const todayKey = toKey(new Date())
  const [date, setDate] = useState(todayKey)
  const [content, setContent] = useState('')
  const [loading, setLoading] = useState(true)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [monthNotes, setMonthNotes] = useState<NoteSummary[]>([])
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<NoteSummary[] | null>(null)

  // Kaydedilmemiş içerik takibi (gün değişiminde/çıkışta kaybolmasın)
  const pending = useRef<{ date: string; content: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const monthRange = useMemo(() => {
    const from = toKey(viewMonth)
    const to = toKey(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0))
    return { from, to }
  }, [viewMonth])

  const loadMonth = useCallback(async () => {
    try {
      const res = await fetch(`/api/ajanda?from=${monthRange.from}&to=${monthRange.to}`, { cache: 'no-store' })
      const data = await res.json()
      setMonthNotes(Array.isArray(data.notes) ? data.notes : [])
    } catch {
      setMonthNotes([])
    }
  }, [monthRange])

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    const p = pending.current
    if (!p) return
    pending.current = null
    setSaveState('saving')
    try {
      const res = await fetch('/api/ajanda', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      })
      if (!res.ok) throw new Error()
      setSaveState('saved')
      loadMonth()
    } catch {
      pending.current = pending.current ?? p
      setSaveState('error')
    }
  }, [loadMonth])

  // Seçili günün notunu yükle
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch(`/api/ajanda?date=${date}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return
        setContent(toHtml(data?.note?.content ?? ''))
        setSaveState('idle')
      })
      .catch(() => !cancelled && setContent(''))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [date])

  useEffect(() => {
    loadMonth()
  }, [loadMonth])

  // Sayfadan çıkarken bekleyen notu gönder
  useEffect(() => {
    const handler = () => {
      if (pending.current) {
        fetch('/api/ajanda', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pending.current),
          keepalive: true,
        })
      }
    }
    window.addEventListener('beforeunload', handler)
    return () => {
      window.removeEventListener('beforeunload', handler)
      flush()
    }
  }, [flush])

  // Arama (debounce)
  useEffect(() => {
    const q = search.trim()
    if (!q) {
      setSearchResults(null)
      return
    }
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/ajanda?q=${encodeURIComponent(q)}`, { cache: 'no-store' })
        const data = await res.json()
        setSearchResults(Array.isArray(data.notes) ? data.notes : [])
      } catch {
        setSearchResults([])
      }
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const onChange = (val: string) => {
    setContent(val)
    pending.current = { date, content: val }
    setSaveState('dirty')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(flush, 800)
  }

  const goTo = async (k: string) => {
    if (k === date) return
    await flush()
    setDate(k)
    const d = fromKey(k)
    if (d.getFullYear() !== viewMonth.getFullYear() || d.getMonth() !== viewMonth.getMonth()) {
      setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    }
  }

  const noteDays = useMemo(() => new Set(monthNotes.map((n) => n.date)), [monthNotes])

  const calendarCells = useMemo(() => {
    const first = new Date(viewMonth)
    const offset = (first.getDay() + 6) % 7 // Pazartesi başlangıç
    const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate()
    const cells: (string | null)[] = Array(offset).fill(null)
    for (let i = 1; i <= daysInMonth; i++) cells.push(toKey(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), i)))
    while (cells.length % 7) cells.push(null)
    return cells
  }, [viewMonth])

  const saveLabel: Record<SaveState, { text: string; bg: string }> = {
    idle: { text: '', bg: 'light' },
    dirty: { text: 'Yazılıyor…', bg: 'secondary' },
    saving: { text: 'Kaydediliyor…', bg: 'info' },
    saved: { text: 'Kaydedildi', bg: 'success' },
    error: { text: 'Kaydedilemedi – tekrar deneyin', bg: 'danger' },
  }

  const listToShow = searchResults ?? monthNotes

  return (
    <Row>
      <Col xl={3} lg={4}>
        <Card>
          <CardBody>
            <div className="d-flex align-items-center justify-content-between mb-2">
              <Button
                size="sm"
                variant="light"
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}>
                <IconifyIcon icon="ri:arrow-left-s-line" />
              </Button>
              <span className="fw-semibold text-capitalize">{monthTitle(viewMonth)}</span>
              <Button
                size="sm"
                variant="light"
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}>
                <IconifyIcon icon="ri:arrow-right-s-line" />
              </Button>
            </div>

            <div className="d-grid text-center" style={{ gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
              {WEEK_DAYS.map((w) => (
                <small key={w} className="text-muted fw-medium py-1">
                  {w}
                </small>
              ))}
              {calendarCells.map((k, i) =>
                k ? (
                  <button
                    key={k}
                    type="button"
                    onClick={() => goTo(k)}
                    className={`btn btn-sm p-0 position-relative ${
                      k === date ? 'btn-primary' : k === todayKey ? 'btn-soft-primary' : 'btn-light'
                    }`}
                    style={{ height: 34 }}>
                    {Number(k.slice(8))}
                    {noteDays.has(k) && (
                      <span
                        className={`position-absolute rounded-circle ${k === date ? 'bg-white' : 'bg-success'}`}
                        style={{ width: 5, height: 5, bottom: 3, left: '50%', transform: 'translateX(-50%)' }}
                      />
                    )}
                  </button>
                ) : (
                  <span key={`e${i}`} />
                ),
              )}
            </div>

            <hr />
            <Form.Control
              size="sm"
              placeholder="Notlarda ara…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="mb-2"
            />
            <h6 className="text-muted text-uppercase fs-12 mb-2">
              {searchResults ? `Arama sonuçları (${searchResults.length})` : 'Bu ayın notları'}
            </h6>
            <div style={{ maxHeight: 360, overflowY: 'auto' }}>
              {listToShow.length === 0 && <p className="text-muted small mb-0">Not yok.</p>}
              {listToShow.map((n) => (
                <button
                  key={n.date}
                  type="button"
                  onClick={() => goTo(n.date)}
                  className={`w-100 text-start border-0 rounded p-2 mb-1 ${n.date === date ? 'bg-primary-subtle' : 'bg-light'}`}>
                  <div className="fw-semibold small">
                    {fromKey(n.date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' })}
                  </div>
                  <div className="text-muted small text-truncate">{n.preview}</div>
                </button>
              ))}
            </div>
          </CardBody>
        </Card>
      </Col>

      <Col xl={9} lg={8}>
        <Card>
          <CardBody>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
              <Button variant="light" size="sm" onClick={() => goTo(addDays(date, -1))} title="Önceki gün">
                <IconifyIcon icon="ri:arrow-left-s-line" className="fs-18" />
              </Button>
              <h4 className="mb-0 text-capitalize">{longDate(date)}</h4>
              <Button variant="light" size="sm" onClick={() => goTo(addDays(date, 1))} title="Sonraki gün">
                <IconifyIcon icon="ri:arrow-right-s-line" className="fs-18" />
              </Button>
              {date !== todayKey && (
                <Button variant="soft-primary" size="sm" onClick={() => goTo(todayKey)}>
                  Bugün
                </Button>
              )}
              <Form.Control
                type="date"
                size="sm"
                value={date}
                onChange={(e) => e.target.value && goTo(e.target.value)}
                style={{ width: 160 }}
              />
              <div className="ms-auto">
                {saveLabel[saveState].text && <Badge bg={saveLabel[saveState].bg}>{saveLabel[saveState].text}</Badge>}
              </div>
            </div>

            <RichEditor
              value={content}
              resetKey={date}
              disabled={loading}
              onChange={onChange}
              onBlur={flush}
              placeholder={loading ? 'Yükleniyor…' : 'Bugün neler oldu, neler yapılacak? Notlarını buraya yaz…'}
            />
            <small className="text-muted d-block mt-2">
              Notlar otomatik kaydedilir ve yalnızca sana görünür.
            </small>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}

export default AgendaView
