'use client'
import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Card, Form, Modal } from 'react-bootstrap'
import { OFFER_STATUSES, type OfferInput } from '@/lib/customer-property-offers'
import PropertyOfferFields, { Field, OfferPhotos, emptyOfferDraft, offerPayload, type OfferDraft } from './PropertyOfferFields'
import PropertyResultsMap, { type MapPoint } from '@/app/(admin)/property/components/PropertyResultsMap'
import { propertyTypeLabel } from '@/lib/property-taxonomy'
import OfferBuyersModal from './OfferBuyersModal'

type CustomerOption = { id: string; adSoyad: string }
type Offer = OfferInput & {
  id: string
  updatedAt: string
  createdAt: string
  convertedPropertyId?: string | null
  customer: CustomerOption
  /** The same customer's active requests; `takas` marks one that gives this property in exchange. */
  customerDemands?: Array<{ id: string; summary: string; takas: boolean }>
  /** Our customers whose active request fits this property. */
  buyerCount?: number
  createdBy: { firstName: string | null; lastName: string | null; email: string }
}
type Draft = OfferDraft

const offerPrice = (o: Offer) =>
  o.price == null
    ? 'Fiyat görüşülecek'
    : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: o.currency, maximumFractionDigits: 0 }).format(Number(o.price)) +
      (o.transactionType === 'RENT' ? ' / ay' : '')
const statusColor = (status: Offer['status']) =>
  status === 'AGREED' ? 'success' : status === 'DECLINED' || status === 'ARCHIVED' ? 'secondary' : 'primary'

/** "Arayan müşteriler" with the number of fitting customers; it pulses when there is someone to call. */
function BuyersButton({ count, onClick, compact = false }: { count?: number; onClick: () => void; compact?: boolean }) {
  const has = (count ?? 0) > 0
  return (
    <Button
      variant={has ? 'success' : 'soft-secondary'}
      size="sm"
      className={has ? 'nw-buyers-pulse' : undefined}
      title={has ? `${count} müşterinin talebi bu mülke uyuyor` : 'Şu an uyan talep yok'}
      onClick={onClick}>
      {compact ? 'Arayan' : 'Arayan müşteriler'}
      <Badge bg={has ? 'light' : 'secondary'} text={has ? 'success' : undefined} pill className="ms-2">
        {count ?? 0}
      </Badge>
    </Button>
  )
}

function ConvertLink({ offer, grow = false }: { offer: Offer; grow?: boolean }) {
  return offer.convertedPropertyId ? (
    <Link href={`/property/details/${offer.convertedPropertyId}`} className={`btn btn-soft-secondary btn-sm${grow ? ' flex-fill' : ''}`}>
      İlanı aç
    </Link>
  ) : (
    <Link href={`/property/add?fromOffer=${encodeURIComponent(offer.id)}`} className={`btn btn-soft-primary btn-sm${grow ? ' flex-fill' : ''}`}>
      İlana çevir
    </Link>
  )
}

const PULSE_CSS = `@keyframes nwBuyersPulse{0%{box-shadow:0 0 0 0 rgba(25,135,84,.55)}70%{box-shadow:0 0 0 9px rgba(25,135,84,0)}100%{box-shadow:0 0 0 0 rgba(25,135,84,0)}}
.nw-buyers-pulse{animation:nwBuyersPulse 1.6s ease-out infinite}
@media (prefers-reduced-motion:reduce){.nw-buyers-pulse{animation:none}}`
const empty = emptyOfferDraft
async function request(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: 'no-store', ...init })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error || 'İşlem tamamlanamadı')
  return d
}
function CustomerSearch({ onSelect }: { onSelect: (c: CustomerOption) => void }) {
  const [q, setQ] = useState(''),
    [items, setItems] = useState<CustomerOption[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    const timer = setTimeout(() => {
      request(`/api/crm/meeting-options?type=customer&q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((d) => {
          setItems(d)
          setError('')
        })
        .catch((e) => {
          if (e.name !== 'AbortError') setError(e.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q])
  return (
    <div className="mb-3">
      <Form.Control
        autoFocus
        aria-label="Mülkü sunan müşteriyi ara"
        placeholder="Müşteri adıyla ara…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="list-group mt-2 overflow-auto" style={{ maxHeight: 180 }}>
        {items.map((c) => (
          <button type="button" className="list-group-item list-group-item-action" key={c.id} onClick={() => onSelect(c)}>
            {c.adSoyad}
          </button>
        ))}
      </div>
      {loading ? (
        <small role="status">Müşteriler yükleniyor…</small>
      ) : (
        !error &&
        !items.length && (
          <small>
            Müşteri bulunamadı. Önce{' '}
            <Link href="/customers/add" target="_blank">
              müşteri kaydı oluşturun
            </Link>
            .
          </small>
        )
      )}
    </div>
  )
}
export default function CustomerPropertyOffers({ customerId, customerName }: { customerId?: string; customerName?: string }) {
  const [items, setItems] = useState<Offer[]>([]),
    [total, setTotal] = useState(0),
    [pages, setPages] = useState(1),
    [page, setPage] = useState(1)
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState(''),
    [revision, setRevision] = useState(0),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('')
  const [open, setOpen] = useState(false),
    [editing, setEditing] = useState<Offer | null>(null),
    [draft, setDraft] = useState<Draft>(empty(customerId)),
    [customer, setCustomer] = useState<CustomerOption | null>(null)
  const [saving, setSaving] = useState(false),
    [uploading, setUploading] = useState(false),
    [formError, setFormError] = useState(''),
    [success, setSuccess] = useState('')
  const formId = useId()
  const [buyersFor, setBuyersFor] = useState<{ id: string; title: string } | null>(null)
  const [view, setView] = useState<'list' | 'map' | 'cards'>('cards'),
    [points, setPoints] = useState<MapPoint[]>([]),
    [mapNote, setMapNote] = useState('')
  useEffect(() => {
    if (view !== 'map') return
    const controller = new AbortController()
    const p = new URLSearchParams({ q: search, status, map: '1', ...(customerId ? { customerId } : {}) })
    request(`/api/crm/property-offers?${p}`, { signal: controller.signal })
      .then((d: { points: Array<{ id: string; title: string; latitude: number; longitude: number; customerId: string }>; located: number; total: number }) => {
        setPoints(d.points.map((o) => ({ id: o.id, title: o.title, latitude: o.latitude, longitude: o.longitude, href: `/customers/details?id=${o.customerId}&section=offers` })))
        setMapNote(d.total > d.located ? `${d.total - d.located} mülkün konumu işaretlenmediği için haritada yok. Mülkü açıp “Haritada konum seç” ile ekleyebilirsiniz.` : '')
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setMapNote(e.message)
      })
    return () => controller.abort()
  }, [view, customerId, search, status, revision])
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    const timer = setTimeout(() => {
      const p = new URLSearchParams({ q: search, status, page: String(page), ...(customerId ? { customerId } : {}) })
      request(`/api/crm/property-offers?${p}`, { signal: controller.signal })
        .then((d) => {
          setItems(d.items)
          setTotal(d.total)
          setPages(d.pages)
          setError('')
        })
        .catch((e) => {
          if (e.name !== 'AbortError') setError(e.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [customerId, search, status, page, revision])
  const change = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))
  function start(offer?: Offer) {
    setEditing(offer || null)
    setFormError('')
    setDraft(
      offer
        ? { ...offer, price: offer.price == null ? '' : String(offer.price), area: offer.area == null ? '' : String(offer.area) }
        : empty(customerId),
    )
    setCustomer(offer?.customer || (customerId ? { id: customerId, adSoyad: customerName || 'Müşteri' } : null))
    setOpen(true)
  }
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!customer) {
      setFormError('Mülkü sunan müşteriyi seçin.')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      await request(editing ? `/api/crm/property-offers/${editing.id}` : '/api/crm/property-offers', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...offerPayload(draft),
          customerId: customer.id,
          ...(editing ? { updatedAt: editing.updatedAt } : {}),
        }),
      })
      setOpen(false)
      setRevision((r) => r + 1)
      setSuccess(editing ? 'Mülk bilgileri güncellendi.' : 'Müşterinin sunduğu mülk kaydedildi.')
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }
  const busy = saving || uploading
  return (
    <Card className="my-4 customer-property-offers">
      <style>{PULSE_CSS}</style>
      <Card.Header className="d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h4 className="mb-1">Müşterinin sunduğu mülkler</h4>
          <p className="small text-muted mb-0">“Yerimi satın / kiralayın” talepleri ve mülk değerlendirmeleri.</p>
        </div>
        <div className="d-flex gap-2">
          {customerId && (
            <Link href="/panel/crm/sunulan-mulkler" className="btn btn-outline-secondary">
              Tüm teklifler
            </Link>
          )}
          <div className="btn-group" role="group" aria-label="Görünüm">
            <Button variant={view === 'list' ? 'primary' : 'outline-primary'} onClick={() => setView('list')}>
              Liste
            </Button>
            <Button variant={view === 'map' ? 'primary' : 'outline-primary'} onClick={() => setView('map')}>
              Harita
            </Button>
            <Button variant={view === 'cards' ? 'primary' : 'outline-primary'} onClick={() => setView('cards')}>
              Kutu
            </Button>
          </div>
          <Button onClick={() => start()}>＋ Sunulan mülk ekle</Button>
        </div>
      </Card.Header>
      <Card.Body>
        {success && (
          <Alert variant="success" dismissible onClose={() => setSuccess('')}>
            {success}
          </Alert>
        )}
        <div className="row g-2 mb-3">
          <div className="col-md-8">
            <Form.Control
              aria-label="Sunulan mülklerde ara"
              placeholder="Başlık, bölge veya müşteri adıyla ara…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>
          <div className="col-md-4">
            <Form.Select
              aria-label="Sunulan mülk durumu"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}>
              <option value="">Tüm durumlar</option>
              {Object.entries(OFFER_STATUSES).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Form.Select>
          </div>
        </div>
        {view === 'map' ? (
          <>
            <PropertyResultsMap points={points} height={480} />
            {mapNote && <p className="small text-muted mt-2 mb-0">{mapNote}</p>}
          </>
        ) : loading ? (
          <p role="status">Sunulan mülkler yükleniyor…</p>
        ) : error ? (
          <Alert variant="danger">
            {error}{' '}
            <Button variant="link" onClick={() => setRevision((r) => r + 1)}>
              Tekrar dene
            </Button>
          </Alert>
        ) : (
          <>
            <p className="small text-muted">{total} mülk kaydı</p>
            {!items.length ? (
              <div className="crm-empty">
                <h5>{search || status ? 'Bu filtreye uygun mülk yok.' : 'Henüz sunulan bir mülk yok.'}</h5>
                <p className="text-muted mb-0">Müşterinin satmak veya kiraya vermek istediği yerin bilgilerini ve varsa fotoğraflarını ekleyin.</p>
              </div>
            ) : (
              view === 'list' ? (
                <div className="table-responsive">
                  <table className="table table-hover align-middle mb-0">
                    <thead>
                      <tr>
                        <th style={{ width: 64 }} />
                        <th>Mülk</th>
                        <th>Bölge</th>
                        <th>Fiyat</th>
                        <th>Sunan / ne arıyor</th>
                        <th>Durum</th>
                        <th className="text-end">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((o) => (
                        <tr key={o.id}>
                          <td>
                            {o.photos[0] ? (
                              <img src={o.photos[0]} alt="" className="rounded" style={{ width: 56, height: 42, objectFit: 'cover' }} />
                            ) : (
                              <div className="rounded bg-light-subtle" style={{ width: 56, height: 42 }} />
                            )}
                          </td>
                          <td>
                            <button type="button" className="btn btn-link p-0 text-start fw-medium text-dark" onClick={() => start(o)}>
                              {o.title}
                            </button>
                            <div className="small text-muted">
                              {o.transactionType === 'SALE' ? 'Satılık' : 'Kiralık'} · {propertyTypeLabel(o.propertyType)}
                              {o.area ? ` · ${o.area.toLocaleString('tr-TR')} m²` : ''}
                              {o.rooms ? ` · ${o.rooms}` : ''}
                            </div>
                          </td>
                          <td className="small">{[o.city, o.district, o.neighborhood].filter(Boolean).join(' / ')}</td>
                          <td className="text-nowrap">{offerPrice(o)}</td>
                          <td className="small" style={{ maxWidth: 260 }}>
                            <Link href={`/customers/details?id=${o.customer.id}`}>{o.customer.adSoyad}</Link>
                            {!!o.customerDemands?.length && (
                              <div className="text-muted text-truncate" title={o.customerDemands.map((d) => d.summary).join('\n')}>
                                {o.customerDemands.some((d) => d.takas) ? <Badge bg="warning" text="dark" className="me-1">takas</Badge> : 'Arıyor: '}
                                {o.customerDemands[0].summary}
                              </div>
                            )}
                          </td>
                          <td>
                            <Badge bg={statusColor(o.status)}>{OFFER_STATUSES[o.status]}</Badge>
                          </td>
                          <td className="text-end text-nowrap">
                            <div className="d-inline-flex gap-1">
                              <BuyersButton count={o.buyerCount} onClick={() => setBuyersFor({ id: o.id, title: o.title })} compact />
                              <ConvertLink offer={o} />
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
              <div className="row g-3">
                {items.map((o) => (
                  <div key={o.id} className="col-md-6 col-xl-4">
                    <article className="border rounded overflow-hidden h-100 d-flex flex-column bg-body">
                      {o.photos[0] ? (
                        <button type="button" className="border-0 p-0 bg-transparent" aria-label={`${o.title} detayını aç`} onClick={() => start(o)}>
                          <img src={o.photos[0]} alt={o.title} className="w-100" style={{ height: 170, objectFit: 'cover' }} />
                        </button>
                      ) : (
                        <div className="d-flex align-items-center justify-content-center bg-light-subtle text-muted small" style={{ height: 170 }}>
                          Fotoğraf eklenmedi
                        </div>
                      )}
                      <div className="p-3 d-flex flex-column flex-grow-1">
                        <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                          <Badge bg="primary-subtle" text="primary">
                            {o.transactionType === 'SALE' ? 'Satılık' : 'Kiralık'} · {propertyTypeLabel(o.propertyType)}
                          </Badge>
                          <Badge bg={statusColor(o.status)}>{OFFER_STATUSES[o.status]}</Badge>
                        </div>
                        <h5 className="mb-1 text-truncate" title={o.title}>
                          {o.title}
                        </h5>
                        <p className="small text-muted mb-2 text-truncate">{[o.city, o.district, o.neighborhood].filter(Boolean).join(' / ') || '—'}</p>
                        <div className="d-flex justify-content-between align-items-baseline mb-2">
                          <strong className="fs-18">{offerPrice(o)}</strong>
                          <span className="small text-muted">
                            {[o.area ? `${o.area.toLocaleString('tr-TR')} m²` : '', o.rooms ? o.rooms : ''].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        <Link href={`/customers/details?id=${o.customer.id}`} className="small mb-2 text-truncate">
                          Sunan: {o.customer.adSoyad}
                        </Link>
                        {!!o.customerDemands?.length && (
                          <div className="border border-info-subtle bg-info-subtle rounded p-2 small mb-3">
                            <div className="fw-semibold mb-1">
                              {o.customerDemands.some((d) => d.takas) ? 'Takas: karşılığında arıyor' : 'Bu müşteri ayrıca arıyor'}
                            </div>
                            <ul className="mb-0 ps-3">
                              {o.customerDemands.slice(0, 2).map((d) => (
                                <li key={d.id || d.summary}>
                                  {d.summary || 'Talep'}
                                  {d.takas && <Badge bg="warning" text="dark" className="ms-1">takas</Badge>}
                                </li>
                              ))}
                            </ul>
                            {o.customerDemands.length > 2 && (
                              <Link href={`/customers/details?id=${o.customer.id}`}>+{o.customerDemands.length - 2} talep daha</Link>
                            )}
                          </div>
                        )}
                        <div className="mt-auto d-grid gap-2">
                          <BuyersButton count={o.buyerCount} onClick={() => setBuyersFor({ id: o.id, title: o.title })} />
                          <div className="d-flex gap-2">
                            <Button variant="outline-primary" size="sm" className="flex-fill" onClick={() => start(o)}>
                              Detay / düzenle
                            </Button>
                            <ConvertLink offer={o} grow />
                          </div>
                        </div>
                      </div>
                    </article>
                  </div>
                ))}
              </div>
              )
            )}
            {pages > 1 && (
              <div className="d-flex align-items-center justify-content-center gap-3 mt-4">
                <Button variant="outline-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Önceki
                </Button>
                <span>
                  {page} / {pages}
                </span>
                <Button variant="outline-secondary" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                  Sonraki
                </Button>
              </div>
            )}
          </>
        )}
      </Card.Body>
      <OfferBuyersModal offerId={buyersFor?.id ?? null} title={buyersFor?.title ?? ''} onHide={() => setBuyersFor(null)} />
      <Modal show={open} onHide={() => !busy && setOpen(false)} size="xl" centered scrollable backdrop="static">
        <Modal.Header closeButton={!busy}>
          <Modal.Title>{editing ? 'Sunulan mülk · Detay ve düzenleme' : 'Müşterinin sunduğu yeni mülk'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form id={formId} onSubmit={save}>
            <fieldset disabled={busy}>
              {formError && <Alert variant="danger">{formError}</Alert>}
              <div className="row g-4">
                <div className="col-lg-7">
                  <h5>Mülkü sunan müşteri</h5>
                  {customer ? (
                    <div className="border rounded p-3 mb-3 d-flex justify-content-between">
                      <strong>{customer.adSoyad}</strong>
                      {!customerId && !editing && (
                        <Button variant="link" size="sm" onClick={() => setCustomer(null)}>
                          Değiştir
                        </Button>
                      )}
                    </div>
                  ) : (
                    <CustomerSearch onSelect={setCustomer} />
                  )}
                  <PropertyOfferFields draft={draft} onChange={change} />
                </div>
                <div className="col-lg-5">
                  <OfferPhotos draft={draft} onChange={(photos) => change('photos', photos)} onBusy={setUploading} />
                  <Form.Group controlId={`${formId}-status`} className="mb-3">
                    <Form.Label>Değerlendirme durumu</Form.Label>
                    <Form.Select value={draft.status} onChange={(e) => change('status', e.target.value as Draft['status'])}>
                      {Object.entries(OFFER_STATUSES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                  <div className="row g-3">
                    <Field
                      label="Görüşme ve ekip notları"
                      wide
                      type="textarea"
                      value={draft.notes}
                      onChange={(v) => change('notes', v)}
                      maxLength={10000}
                      placeholder="Mülk sahibi ne söyledi? Pazarlık payı, randevu, sonraki adım…"
                    />
                  </div>
                  {editing && (
                    <div className="small text-muted mt-4">
                      <p className="mb-1">
                        Kaydeden: {[editing.createdBy.firstName, editing.createdBy.lastName].filter(Boolean).join(' ') || editing.createdBy.email}
                      </p>
                      <p className="mb-1">Kayıt: {new Date(editing.createdAt).toLocaleString('tr-TR')}</p>
                      <p>Son güncelleme: {new Date(editing.updatedAt).toLocaleString('tr-TR')}</p>
                      <Link
                        className="btn btn-sm btn-outline-primary"
                        href={`/pages/calendar?followUp=${encodeURIComponent(`${editing.customer.adSoyad} · ${editing.title} için görüşme`)}`}
                        target="_blank">
                        İnceleme / görüşme planla
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </fieldset>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" disabled={busy} onClick={() => setOpen(false)}>
            Vazgeç
          </Button>
          <Button form={formId} type="submit" disabled={busy || !customer}>
            {uploading ? 'Fotoğraflar yükleniyor…' : saving ? 'Kaydediliyor…' : editing ? 'Değişiklikleri kaydet' : 'Sunulan mülkü kaydet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Card>
  )
}
