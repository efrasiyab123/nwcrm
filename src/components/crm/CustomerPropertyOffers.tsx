'use client'
import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Button, Card, Form, Modal } from 'react-bootstrap'
import { OFFER_STATUSES, OFFER_TYPES, type OfferInput } from '@/lib/customer-property-offers'

type CustomerOption = { id: string; adSoyad: string }
type Offer = OfferInput & {
  id: string
  updatedAt: string
  createdAt: string
  customer: CustomerOption
  createdBy: { firstName: string | null; lastName: string | null; email: string }
}
type Draft = Omit<OfferInput, 'price' | 'area'> & { price: string; area: string }
const empty = (customerId = ''): Draft => ({
  customerId,
  title: '',
  transactionType: 'SALE',
  propertyType: 'Daire',
  city: '',
  district: '',
  neighborhood: '',
  address: '',
  price: '',
  currency: 'TRY',
  area: '',
  rooms: '',
  parcel: '',
  description: '',
  notes: '',
  photos: [],
  status: 'NEW',
})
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
function Field({
  label,
  value,
  onChange,
  required = false,
  type = 'text',
  maxLength = 200,
  placeholder = '',
  wide = false,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  required?: boolean
  type?: string
  maxLength?: number
  placeholder?: string
  wide?: boolean
}) {
  const id = useId()
  return (
    <Form.Group controlId={id} className={wide ? 'col-12' : 'col-md-6'}>
      <Form.Label>
        {label}
        {required ? ' *' : ''}
      </Form.Label>
      <Form.Control
        as={type === 'textarea' ? 'textarea' : undefined}
        type={type === 'textarea' ? undefined : type}
        rows={type === 'textarea' ? 3 : undefined}
        required={required}
        value={value}
        maxLength={maxLength}
        min={type === 'number' ? '0.01' : undefined}
        step={type === 'number' ? '0.01' : undefined}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </Form.Group>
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
  async function upload(files: File[]) {
    if (!files.length) return
    if (draft.photos.length + files.length > 20) {
      setFormError('En fazla 20 fotoğraf ekleyebilirsiniz.')
      return
    }
    if (files.some((f) => f.size > 10 * 1024 * 1024)) {
      setFormError('Her fotoğraf en fazla 10 MB olmalı.')
      return
    }
    setUploading(true)
    setFormError('')
    try {
      for (const file of files) {
        const body = new FormData()
        body.append('file', file)
        const d = await request('/api/crm/property-offers/photos', { method: 'POST', body })
        setDraft((p) => ({ ...p, photos: [...p.photos, d.url] }))
      }
    } catch (e) {
      setFormError(e instanceof Error ? `${e.message} Başarıyla yüklenen fotoğraflar korundu.` : 'Fotoğraf yüklenemedi')
    } finally {
      setUploading(false)
    }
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
          ...draft,
          customerId: customer.id,
          area: draft.area === '' ? null : Number(draft.area),
          price: draft.price || null,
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
        {loading ? (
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
              <div className="row g-3">
                {items.map((o) => (
                  <div key={o.id} className="col-md-6 col-xl-4">
                    <article className="border rounded overflow-hidden h-100 d-flex flex-column">
                      {o.photos[0] ? (
                        <button type="button" className="border-0 p-0 bg-transparent" aria-label={`${o.title} detayını aç`} onClick={() => start(o)}>
                          <img src={o.photos[0]} alt={o.title} className="w-100" style={{ height: 180, objectFit: 'cover' }} />
                        </button>
                      ) : (
                        <div className="d-flex align-items-center justify-content-center bg-light-subtle text-muted" style={{ height: 100 }}>
                          Fotoğraf eklenmedi
                        </div>
                      )}
                      <div className="p-3 d-flex flex-column flex-grow-1">
                        <div className="d-flex flex-wrap gap-2 mb-2">
                          <Badge bg="primary-subtle" text="primary">
                            {o.transactionType === 'SALE' ? 'Satılık' : 'Kiralık'} · {o.propertyType}
                          </Badge>
                          <Badge
                            bg={o.status === 'AGREED' ? 'success' : o.status === 'DECLINED' || o.status === 'ARCHIVED' ? 'secondary' : 'primary'}>
                            {OFFER_STATUSES[o.status]}
                          </Badge>
                        </div>
                        <h5>{o.title}</h5>
                        <p className="small text-muted mb-2">{[o.city, o.district, o.neighborhood].filter(Boolean).join(' / ')}</p>
                        <strong className="fs-18">
                          {o.price == null
                            ? 'Fiyat görüşülecek'
                            : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: o.currency, maximumFractionDigits: 2 }).format(
                                Number(o.price),
                              )}
                          {o.transactionType === 'RENT' && o.price != null ? ' / ay' : ''}
                        </strong>
                        <p className="small mt-2">
                          {[
                            o.area ? `${o.area.toLocaleString('tr-TR')} m²` : '',
                            o.rooms ? `${o.rooms} oda` : '',
                            o.parcel ? `Ada/parsel: ${o.parcel}` : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <Link href={`/customers/details?id=${o.customer.id}`} className="small mb-3">
                          Sunan: {o.customer.adSoyad}
                        </Link>
                        <Button variant="outline-primary" className="mt-auto" onClick={() => start(o)}>
                          Detay / düzenle
                        </Button>
                      </div>
                    </article>
                  </div>
                ))}
              </div>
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
                  <div className="row g-3">
                    <Field
                      label="Mülk başlığı"
                      required
                      wide
                      value={draft.title}
                      onChange={(v) => change('title', v)}
                      placeholder="Yazır’da satılık 3+1 daire"
                    />
                    <Form.Group className="col-md-6" controlId={`${formId}-transaction`}>
                      <Form.Label>İşlem</Form.Label>
                      <Form.Select
                        value={draft.transactionType}
                        onChange={(e) => change('transactionType', e.target.value as Draft['transactionType'])}>
                        <option value="SALE">Satılık</option>
                        <option value="RENT">Kiralık</option>
                      </Form.Select>
                    </Form.Group>
                    <Form.Group className="col-md-6" controlId={`${formId}-type`}>
                      <Form.Label>Mülk türü</Form.Label>
                      <Form.Select value={draft.propertyType} onChange={(e) => change('propertyType', e.target.value)}>
                        {OFFER_TYPES.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                    <Field label="İl / bölge" required value={draft.city} onChange={(v) => change('city', v)} maxLength={100} />
                    <Field label="İlçe" value={draft.district} onChange={(v) => change('district', v)} maxLength={100} />
                    <Field label="Mahalle / mevki" value={draft.neighborhood} onChange={(v) => change('neighborhood', v)} maxLength={150} />
                    <Field label="Ada / parsel" value={draft.parcel} onChange={(v) => change('parcel', v)} maxLength={100} />
                    <Field label="Açık adres" wide value={draft.address} onChange={(v) => change('address', v)} maxLength={1000} />
                    <Field
                      label={draft.transactionType === 'RENT' ? 'İstenen aylık kira' : 'İstenen satış fiyatı'}
                      type="number"
                      value={draft.price}
                      onChange={(v) => change('price', v)}
                      placeholder="Bilinmiyorsa boş bırakın"
                    />
                    <Form.Group className="col-md-6" controlId={`${formId}-currency`}>
                      <Form.Label>Para birimi</Form.Label>
                      <Form.Select value={draft.currency} onChange={(e) => change('currency', e.target.value)}>
                        {['TRY', 'USD', 'EUR', 'GBP'].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                    <Field label="Brüt alan (m²)" type="number" value={draft.area} onChange={(v) => change('area', v)} />
                    <Field label="Oda sayısı" value={draft.rooms} onChange={(v) => change('rooms', v)} maxLength={40} placeholder="Örn. 3+1" />
                    <Field
                      label="Mülkün özellikleri"
                      wide
                      type="textarea"
                      value={draft.description}
                      onChange={(v) => change('description', v)}
                      maxLength={10000}
                      placeholder="Kat, bina yaşı, cephe, kullanım durumu, tapu bilgisi…"
                    />
                  </div>
                </div>
                <div className="col-lg-5">
                  <h5>
                    Fotoğraflar <span className="text-muted">({draft.photos.length}/20)</span>
                  </h5>
                  <Form.Control
                    aria-label="Sunulan mülk fotoğrafları"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    disabled={busy || draft.photos.length >= 20}
                    onChange={(e) => {
                      const input = e.target as HTMLInputElement
                      void upload(Array.from(input.files || []))
                      input.value = ''
                    }}
                  />
                  <p className="small text-muted mt-2">Fotoğraf zorunlu değil. Her biri en fazla 10 MB; ilk fotoğraf kapaktır.</p>
                  {uploading && <p role="status">Fotoğraflar yükleniyor…</p>}
                  <div className="row g-2 mb-4">
                    {draft.photos.map((url, i) => (
                      <div key={url} className="col-6">
                        <div className="border rounded p-2">
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            <img src={url} alt={`Mülk fotoğrafı ${i + 1}`} className="w-100 rounded" style={{ height: 120, objectFit: 'cover' }} />
                          </a>
                          <div className="d-flex flex-wrap gap-1 mt-2">
                            <Button
                              type="button"
                              size="sm"
                              variant={i === 0 ? 'primary' : 'outline-secondary'}
                              disabled={i === 0}
                              onClick={() => change('photos', [url, ...draft.photos.filter((p) => p !== url)])}>
                              {i === 0 ? 'Kapak' : 'Kapak yap'}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline-danger"
                              aria-label={`Fotoğraf ${i + 1} kaldır`}
                              onClick={() =>
                                change(
                                  'photos',
                                  draft.photos.filter((p) => p !== url),
                                )
                              }>
                              Kaldır
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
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
