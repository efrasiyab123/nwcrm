'use client'
import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Form, Modal } from 'react-bootstrap'
import Link from 'next/link'
import MemberPicker from '@/components/crm/MemberPicker'
import { useSession } from 'next-auth/react'
import { MEETING_KINDS, PROPERTY_OUTCOMES, type MeetingInput } from '@/lib/crm-meetings'

type Option = { id: string; title?: string; adSoyad?: string }
type Meeting = {
  id: string
  updatedAt: string
  createdAt: string
  occurredAt: string
  notes: string
  kind: keyof typeof MEETING_KINDS
  customer: { id: string; adSoyad: string }
  actor: { firstName: string | null; lastName: string | null; email: string }
  properties: { propertyId: string; outcome: keyof typeof PROPERTY_OUTCOMES; notes: string; property: { id: string; title: string } }[]
}
const localDate = (value?: string) => {
  const d = value ? new Date(value) : new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
async function jsonFetch(url: string, init?: RequestInit) {
  const res = await fetch(url, { cache: 'no-store', ...init })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'İşlem başarısız')
  return data
}
function SearchOptions({ type, onSelect, selected = [] }: { type: 'customer' | 'property'; onSelect: (option: Option) => void; selected?: string[] }) {
  const [q, setQ] = useState('')
  const { data: session } = useSession()
  const [followupDate, setFollowupDate] = useState('')
  const [followupTitle, setFollowupTitle] = useState('Takip görüşmesi')
  const [followupUsers, setFollowupUsers] = useState<string[]>([])
  const [items, setItems] = useState<Option[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => {
      jsonFetch(`/api/crm/meeting-options?type=${type}&q=${encodeURIComponent(q)}`)
        .then((data) => {
          if (live) {
            setItems(data)
            setError('')
          }
        })
        .catch((e) => {
          if (live) setError(e.message)
        })
    }, 250)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [q, type])
  return (
    <div>
      <Form.Control
        aria-label={type === 'customer' ? 'Müşteri ara' : 'Mülk ara'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={type === 'customer' ? 'Müşteri adıyla ara…' : 'Mülk başlığıyla ara…'}
      />
      {error && <div className="text-danger small mt-2">{error}</div>}
      <div className="list-group mt-2 overflow-auto" style={{ maxHeight: 160 }}>
        {items.map((item) => (
          <button type="button" key={item.id} disabled={selected.includes(item.id)} className="list-group-item list-group-item-action" onClick={() => onSelect(item)}>
            {item.title || item.adSoyad}{selected.includes(item.id) && ' · Eklendi ✓'}
          </button>
        ))}
      </div>
      {!error && items.length === 0 && <p className="small text-muted mt-2">Sonuç bulunamadı.</p>}
    </div>
  )
}
export default function MeetingTimeline({
  customerId,
  customerName,
  propertyId,
  propertyTitle,
}: {
  customerId?: string
  customerName?: string
  propertyId?: string
  propertyTitle?: string
}) {
  const { data: session } = useSession()
  const [followupDate, setFollowupDate] = useState('')
  const [followupTitle, setFollowupTitle] = useState('Takip görüşmesi')
  const [followupUsers, setFollowupUsers] = useState<string[]>([])
  const [items, setItems] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [customer, setCustomer] = useState<Option | null>(null)
  const [properties, setProperties] = useState<(MeetingInput['properties'][number] & { title: string })[]>([])
  const [notes, setNotes] = useState('')
  const [kind, setKind] = useState<MeetingInput['kind']>('MEETING')
  const [date, setDate] = useState('')
  const [editing, setEditing] = useState<Meeting | null>(null)
  const [search, setSearch] = useState('')
  const [outcomeFilter, setOutcomeFilter] = useState('')
  useEffect(() => {
    let live = true
    setLoading(true)
    const params = new URLSearchParams(customerId ? { customerId } : { propertyId: propertyId || '' })
    jsonFetch(`/api/crm/meetings?${params}`)
      .then((data) => {
        if (live) {
          setItems(data)
          setError('')
        }
      })
      .catch((e) => {
        if (live) setError(e.message)
      })
      .finally(() => {
        if (live) setLoading(false)
      })
    return () => {
      live = false
    }
  }, [customerId, propertyId, revision])
  const start = () => {
    setEditing(null)
    setFollowupDate(''); setFollowupTitle('Takip görüşmesi'); setFollowupUsers(session?.user?.id ? [session.user.id] : [])
    setCustomer(customerId ? { id: customerId, adSoyad: customerName } : null)
    setProperties(propertyId ? [{ propertyId, title: propertyTitle || 'Bu mülk', outcome: 'UNDECIDED', notes: '' }] : [])
    setNotes('')
    setKind('MEETING')
    setDate(localDate())
    setFormError('')
    setOpen(true)
  }
  const edit = (meeting: Meeting) => {
    setEditing(meeting)
    setCustomer({ id: meeting.customer.id, adSoyad: meeting.customer.adSoyad })
    setProperties(meeting.properties.map(p => ({ propertyId: p.propertyId, title: p.property.title, outcome: p.outcome, notes: p.notes })))
    setNotes(meeting.notes); setKind(meeting.kind); setDate(localDate(meeting.occurredAt)); setFormError(''); setOpen(true)
  }
  const filtered = items.filter(m => (!outcomeFilter || m.properties.some(p => p.outcome === outcomeFilter)) &&
    [m.notes, m.customer.adSoyad, ...m.properties.flatMap(p => [p.property.title, p.notes])].join(' ').toLocaleLowerCase('tr-TR').includes(search.trim().toLocaleLowerCase('tr-TR')))
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!customer) {
      setFormError('Müşteri seçin.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await jsonFetch(editing ? `/api/crm/meetings/${editing.id}` : '/api/crm/meetings', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customer.id,
          ...(editing ? { updatedAt: editing.updatedAt } : {}),
          ...(!editing && followupDate ? { followup: { dueDate: new Date(followupDate).toISOString(), title: followupTitle, assigneeId: followupUsers[0] || session?.user?.id || '' } } : {}),
          kind,
          occurredAt: new Date(date).toISOString(),
          notes,
          properties: properties.map(({ title, ...p }) => p),
        }),
      })
      setOpen(false)
      setRevision((r) => r + 1)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }
  return (
    <Card className="meeting-timeline my-4">
      <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h4 className="mb-1">Görüşmeler & mülk yorumları</h4>
          <p className="text-muted small mb-0">Öneriler, yer gösterimleri ve müşterinin her mülke verdiği yanıt.</p>
        </div>
        <div className="d-flex gap-2"><Button variant="outline-secondary" disabled={loading} onClick={() => setRevision(r => r + 1)}>Yenile</Button><Button onClick={start}>＋ Görüşme ekle</Button></div>
      </Card.Header>
      <Card.Body>
        {items.length > 0 && <div className="row g-2 mb-4">
          <div className="col-md-8"><Form.Control aria-label="Görüşmelerde ara" placeholder="Mülk adı veya görüşme notunda ara…" value={search} onChange={e => setSearch(e.target.value)} /></div>
          <div className="col-md-4"><Form.Select aria-label="Mülk ilgi durumuna göre filtrele" value={outcomeFilter} onChange={e => setOutcomeFilter(e.target.value)}>
            <option value="">Tüm sonuçlar</option>{Object.entries(PROPERTY_OUTCOMES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </Form.Select></div>
          <small className="text-muted">{filtered.length} görüşme · {new Set(items.flatMap(m => m.properties.map(p => p.propertyId))).size} farklı mülk</small>
        </div>}
        {loading ? (
          <p role="status">Görüşmeler yükleniyor…</p>
        ) : error ? (
          <Alert variant="danger">
            {error}{' '}
            <Button size="sm" variant="outline-danger" onClick={() => setRevision((r) => r + 1)}>
              Tekrar dene
            </Button>
          </Alert>
        ) : items.length === 0 ? (
          <div className="crm-empty">
            <h5>İlk görüşmeyi kaydedin</h5>
            <p className="text-muted mb-0">Bir görüşmeye birden fazla mülk ekleyin; ilgi durumlarını ayrı ayrı takip edin.</p>
          </div>
        ) : (
          filtered.map((m) => (
            <article key={m.id} className="crm-activity">
              <div className="d-flex flex-wrap gap-2 justify-content-between">
                <div>
                  <Badge bg="primary-subtle" text="primary">
                    {MEETING_KINDS[m.kind] || m.kind}
                  </Badge>{' '}
                  <Link href={`/customers/details?id=${m.customer.id}`} className="fw-semibold">
                    {m.customer.adSoyad}
                  </Link>
                </div>
                <time className="small text-muted">{new Date(m.occurredAt).toLocaleString('tr-TR')}</time>
              </div>
              <p className="mt-3" style={{ whiteSpace: 'pre-wrap' }}>
                {m.notes}
              </p>
              <div className="d-grid gap-2">
                {m.properties.map((p) => (
                  <div key={p.propertyId} className={`crm-property-outcome ${p.propertyId === propertyId ? 'border-primary' : ''}`}>
                    <div className="d-flex flex-wrap justify-content-between gap-2">
                      <Link href={`/property/details/${p.propertyId}`} className="fw-medium">
                        {p.property.title}
                      </Link>
                      <Badge
                        bg={p.outcome === 'NOT_INTERESTED' ? 'danger-subtle' : p.outcome === 'UNDECIDED' ? 'warning-subtle' : 'success-subtle'}
                        text={p.outcome === 'NOT_INTERESTED' ? 'danger' : p.outcome === 'UNDECIDED' ? 'warning' : 'success'}>
                        {PROPERTY_OUTCOMES[p.outcome]}
                      </Badge>
                    </div>
                    {p.notes && (
                      <p className="small mb-0 mt-2" style={{ whiteSpace: 'pre-wrap' }}>
                        {p.notes}
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <Link
                className="btn btn-sm btn-outline-primary mt-3"
                href={`/pages/calendar?followUp=${encodeURIComponent(m.customer.adSoyad + ' ile takip görüşmesi')}`}>
                Takip planla
              </Link>
              <Button variant="outline-secondary" size="sm" className="mt-3 ms-2" onClick={() => edit(m)}>Görüşmeyi düzenle</Button>
              <small className="text-muted d-block mt-3">
                Kaydeden: {[m.actor.firstName, m.actor.lastName].filter(Boolean).join(' ') || m.actor.email}
                {new Date(m.updatedAt).getTime() > new Date(m.createdAt).getTime() && ` · Düzenlendi: ${new Date(m.updatedAt).toLocaleString('tr-TR')}`}
              </small>
            </article>
          ))
        )}
        {!loading && !error && items.length > 0 && filtered.length === 0 && <p className="text-muted">Bu arama ve sonuca uygun görüşme bulunamadı.</p>}
        {items.length === 100 && <p className="text-muted small">Son 100 görüşme gösteriliyor.</p>}
      </Card.Body>
      <Modal show={open} onHide={() => !saving && setOpen(false)} size="lg" centered scrollable backdrop="static">
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? 'Görüşmeyi düzenle' : 'Görüşme kaydı'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form id="meeting-form" onSubmit={save}>
            <fieldset disabled={saving}>
              {formError && <Alert variant="danger">{formError}</Alert>}
              {!editing && <div className="border rounded p-3 mb-3"><h6>Sonraki adım</h6><Form.Label htmlFor="meeting-followup">Tekrar arama / takip tarihi (isteğe bağlı)</Form.Label><Form.Control id="meeting-followup" type="datetime-local" value={followupDate} onChange={e => setFollowupDate(e.target.value)} />{followupDate && <><Form.Control className="my-2" aria-label="Takip başlığı" value={followupTitle} onChange={e=>setFollowupTitle(e.target.value)} /><MemberPicker label="Takip sorumlusu" value={followupUsers} onChange={setFollowupUsers} /></>}<small className="text-muted">Tarih seçilirse görüşmeyle birlikte ajandaya ve görev listesine kaydedilir. Personel kendi adına, yönetici ekip adına takip oluşturabilir.</small></div>}
              <Form.Label>Müşteri</Form.Label>
              {customer ? (
                <div className="d-flex justify-content-between border rounded p-3 mb-3">
                  <strong>{customer.adSoyad || customerName}</strong>
                  {!customerId && !editing && (
                    <Button size="sm" variant="link" onClick={() => setCustomer(null)}>
                      Değiştir
                    </Button>
                  )}
                </div>
              ) : (
                <SearchOptions type="customer" onSelect={setCustomer} />
              )}
              <div className="row g-3 my-1">
                <Form.Group className="col-md-6" controlId="meeting-kind">
                  <Form.Label>Görüşme türü</Form.Label>
                  <Form.Select value={kind} onChange={(e) => setKind(e.target.value as MeetingInput['kind'])}>
                    {Object.entries(MEETING_KINDS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="col-md-6" controlId="meeting-date">
                  <Form.Label>Tarih ve saat</Form.Label>
                  <Form.Control type="datetime-local" required value={date} onChange={(e) => setDate(e.target.value)} />
                </Form.Group>
              </div>
              <Form.Group className="my-3" controlId="meeting-notes">
                <Form.Label>Neler konuşuldu?</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  required
                  maxLength={10000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Müşterinin beklentileri, görüşme sonucu ve sonraki adımlar…"
                />
              </Form.Group>
              <h5>
                Konuşulan mülkler <span className="text-muted">({properties.length})</span>
              </h5>
              <SearchOptions
                type="property"
                selected={properties.map(p => p.propertyId)}
                onSelect={(o) =>
                  setProperties((ps) =>
                    ps.some((p) => p.propertyId === o.id) ? ps : [...ps, { propertyId: o.id, title: o.title || '', outcome: 'UNDECIDED', notes: '' }],
                  )
                }
              />
              {properties.map((p, i) => (
                <div key={p.propertyId} className="crm-property-outcome mt-3">
                  <div className="d-flex justify-content-between gap-2 mb-2">
                    <Link href={`/property/details/${p.propertyId}`} target="_blank" rel="noopener noreferrer" className="fw-semibold">{p.title} ↗</Link>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      onClick={() => setProperties((ps) => ps.filter((x) => x.propertyId !== p.propertyId))}>
                      Kaldır
                    </Button>
                  </div>
                  <Form.Select
                    aria-label={`${p.title} ilgi durumu`}
                    value={p.outcome}
                    onChange={(e) => setProperties((ps) => ps.map((x, n) => (n === i ? { ...x, outcome: e.target.value as typeof p.outcome } : x)))}>
                    {Object.entries(PROPERTY_OUTCOMES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Form.Select>
                  <Form.Control
                    className="mt-2"
                    as="textarea"
                    rows={2}
                    maxLength={5000}
                    aria-label={`${p.title} yorumu`}
                    placeholder="Bu mülk için yorumu: fiyatı yüksek buldu, konumu beğendi…"
                    value={p.notes}
                    onChange={(e) => setProperties((ps) => ps.map((x, n) => (n === i ? { ...x, notes: e.target.value } : x)))}
                  />
                </div>
              ))}
            </fieldset>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={saving} onClick={() => setOpen(false)}>
            Vazgeç
          </Button>
          <Button type="submit" form="meeting-form" disabled={saving || !customer}>
            {saving ? 'Kaydediliyor…' : editing ? 'Değişiklikleri kaydet' : 'Görüşmeyi kaydet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
  )
}
