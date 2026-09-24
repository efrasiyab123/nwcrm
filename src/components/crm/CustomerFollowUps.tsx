'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Form, Modal } from 'react-bootstrap'

type Item = {
  id: string
  name: string
  advisorName: string
  activity: string
  activityAt: string
  dueAt: string
  status: 'due' | 'upcoming' | 'closed'
  note: string
  version: string | null
}
const labels = { due: 'Sonuç bekliyor', upcoming: 'Planlandı', closed: 'Takip kapalı' }
const date = (value: string) => new Date(value).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })
const inputDate = (days: number) => {
  const d = new Date(Date.now() + days * 86400000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export default function CustomerFollowUps({ customerId }: { customerId?: string }) {
  const [items, setItems] = useState<Item[]>([])
  const [filter, setFilter] = useState('due')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(true)
  const [canEdit, setCanEdit] = useState(false)
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<Item | null>(null)
  const [action, setAction] = useState('SNOOZE')
  const [note, setNote] = useState('')
  const [dueAt, setDueAt] = useState(inputDate(2))
  const [page, setPage] = useState(1)
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/crm/customer-followups${customerId ? `?customerId=${encodeURIComponent(customerId)}` : ''}`, { cache: 'no-store' })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Takipler yüklenemedi')
      setItems(d.items)
      setCanEdit(d.canEdit)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Takipler yüklenemedi')
    } finally {
      setLoading(false)
    }
  }, [customerId])
  useEffect(() => {
    void load()
    const timer = window.setInterval(() => {
      if (!document.hidden) void load()
    }, 60000)
    return () => window.clearInterval(timer)
  }, [load])
  const open = (item: Item, nextAction: string) => {
    setSelected(item)
    setAction(nextAction)
    setNote('')
    setDueAt(inputDate(2))
    setError('')
    setSuccess('')
  }
  const save = async () => {
    if (!selected) return
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/customer-followups', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: selected.id,
          version: selected.version,
          action,
          note,
          dueAt: action === 'SNOOZE' ? new Date(dueAt).toISOString() : undefined,
        }),
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error || 'Kaydedilemedi')
      setSelected(null)
      setSuccess(action === 'CLOSE' ? 'Takip kapatıldı. Müşteri kaydı ve geçmişi korundu.' : 'Takip güncellendi.')
      await load()
      window.dispatchEvent(new Event('crm:followup-updated'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }
  const filtered = items.filter(
    (item) =>
      (filter === 'all' || item.status === filter) &&
      `${item.name} ${item.advisorName}`.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR')),
  )
  return (
    <section className="crm-followups mb-4" aria-label="Müşteri takipleri">
      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
        <div>
          <h5 className="mb-1">Bu müşteride son durum ne?</h5>
          <p className="text-muted mb-0 small">
            Yeni kayıt, görüşme veya mülk seçkisinden 2 gün sonra sonuç sorulur. Görüşme eklenirse takip yeniden başlar.
          </p>
        </div>
        <Button size="sm" variant="outline-secondary" disabled={loading || busy} onClick={() => void load()}>
          Yenile
        </Button>
      </div>
      {error && !selected && <Alert variant="danger">{error}</Alert>}
      {success && (
        <Alert variant="success" role="status">
          {success}
        </Alert>
      )}
      <div className="d-flex flex-wrap gap-2 mb-3">
        {(['due', 'upcoming', 'closed', 'all'] as const).map((key) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? 'primary' : 'outline-secondary'}
            aria-pressed={filter === key}
            onClick={() => {
              setFilter(key)
              setPage(1)
            }}>
            {key === 'all' ? 'Tümü' : labels[key]} <span className="ms-1">{items.filter((i) => key === 'all' || i.status === key).length}</span>
          </Button>
        ))}
        <Form.Control
          className="crm-followup-search"
          aria-label="Müşteri veya danışman ara"
          placeholder="Müşteri veya danışman ara…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(1)
          }}
        />
      </div>
      {loading ? (
        <p role="status">Müşteri takipleri yükleniyor…</p>
      ) : (
        <>
          {!filtered.length && (
            <div className="text-center p-4 border rounded text-muted">
              {filter === 'due'
                ? 'Şu anda sonuç bekleyen müşteri yok. Planlanan takipleri diğer sekmeden görebilirsiniz.'
                : 'Bu filtreye uygun müşteri yok.'}
            </div>
          )}
          <div className="crm-followup-grid">
            {filtered.slice(0, page * 12).map((item) => (
              <article className="crm-followup-card" key={item.id}>
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <Link href={`/customers/details?id=${encodeURIComponent(item.id)}`} className="fw-semibold text-break">
                    {item.name}
                  </Link>
                  <Badge
                    bg={item.status === 'due' ? 'warning' : item.status === 'closed' ? 'secondary' : 'primary'}
                    text={item.status === 'due' ? 'dark' : undefined}>
                    {labels[item.status]}
                  </Badge>
                </div>
                <p className="small text-muted mb-2">Danışman: {item.advisorName}</p>
                <p className="small mb-1">
                  {item.activity} · {date(item.activityAt)}
                </p>
                {item.status !== 'closed' && <p className="small fw-semibold mb-2">Takip: {date(item.dueAt)}</p>}
                {item.note && <p className="small crm-followup-note">Son not: {item.note}</p>}
                {canEdit && (
                  <div className="d-flex gap-2 flex-wrap mt-auto pt-2">
                    {item.status === 'closed' ? (
                      <Button size="sm" variant="outline-primary" onClick={() => open(item, 'REOPEN')}>
                        Yeniden aç
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" variant="outline-primary" onClick={() => open(item, 'SNOOZE')}>
                          Sonuç yaz / tarih belirle
                        </Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => open(item, 'CLOSE')}>
                          Takibi kapat
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
          {filtered.length > page * 12 && (
            <Button variant="link" onClick={() => setPage(page + 1)}>
              Daha fazla göster ({filtered.length - page * 12})
            </Button>
          )}
        </>
      )}
      <Modal show={!!selected} onHide={() => !busy && setSelected(null)} centered>
        <Form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}>
          <Modal.Header closeButton={!busy}>
            <Modal.Title>
              {selected?.name} — {action === 'CLOSE' ? 'Takibi kapat' : action === 'REOPEN' ? 'Takibi yeniden aç' : 'Son durum ve takip'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {error && <Alert variant="danger">{error}</Alert>}
            {action === 'CLOSE' && (
              <p>Müşteri kaydı korunur. Örneğin “Alımdan vazgeçti” veya “İşlem tamamlandı” yazarak bu takibi kapatabilirsiniz.</p>
            )}
            <Form.Group controlId="customer-followup-note" className="mb-3">
              <Form.Label>{action === 'CLOSE' ? 'Kapatma nedeni / sonuç (gerekli)' : 'Son görüşme sonucu / not'}</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                maxLength={2000}
                required={action === 'CLOSE'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Form.Group>
            {action === 'SNOOZE' && (
              <Form.Group controlId="customer-followup-date">
                <Form.Label>Tekrar ne zaman sorulsun?</Form.Label>
                <div className="d-flex gap-2 mb-2">
                  <Button type="button" size="sm" variant="outline-secondary" onClick={() => setDueAt(inputDate(1))}>
                    1 gün sonra
                  </Button>
                  <Button type="button" size="sm" variant="outline-secondary" onClick={() => setDueAt(inputDate(2))}>
                    2 gün sonra
                  </Button>
                </div>
                <Form.Control type="datetime-local" required value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
              </Form.Group>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" disabled={busy} onClick={() => setSelected(null)}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </section>
  )
}
