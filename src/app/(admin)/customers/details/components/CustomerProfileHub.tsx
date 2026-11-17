'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Alert, Badge, Button, Card, CardBody, CardHeader, CardTitle, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import TalepCard from '@/app/(admin)/customers/add/components/TalepCard'
import { defaultTalep, normalizeTalep, type TalepItem, type TimelineEntry } from '@/app/(admin)/customers/add/types/talep'
import PropertyOfferFields, { OfferPhotos, emptyOfferDraft, offerPayload, type OfferDraft } from '@/components/crm/PropertyOfferFields'
import { OFFER_STATUSES } from '@/lib/customer-property-offers'
import { talepSummary } from '@/lib/talep-summary'
import ShowingCertificateDialog from '@/components/crm/ShowingCertificateDialog'
import SelectionDialog from '@/components/crm/SelectionDialog'

// One place for the everyday customer work: add a request, record an offered
// property (with exchange/takas), log a call and set a reminder. Each action
// saves only its own record; the full customer form stays under "Kişi bilgileri".

export type HubTalep = TalepItem & { takasTeklifId?: string }
export type HubOffer = {
  id: string
  title: string
  transactionType: string
  propertyType: string
  city: string
  district: string
  price: string | null
  currency: string
  status: keyof typeof OFFER_STATUSES
  photo: string | null
}
/** A published listing this customer owns (set as "mülk sahibi" on the listing). */
export type HubListing = { id: string; title: string; kind: string; place: string; price: string; archived: boolean }
export type HubTask = { id: string; title: string; dueDate: string | null; taskType: string }

type Props = {
  customerId: string
  customerName: string
  customerPhone: string
  talepler: HubTalep[]
  timeline: TimelineEntry[]
  offers: HubOffer[]
  listings?: HubListing[]
  tasks: HubTask[]
  /** Active smart-match suggestions per request id. */
  matchCounts: Record<string, number>
  showings: HubShowing[]
  /** Dialog to open on arrival, e.g. right after the new-customer wizard. */
  opening?: 'talep' | 'mulk' | 'takas'
}

type Dialog = { kind: 'talep'; talep?: HubTalep; takas?: boolean } | { kind: 'offer' } | { kind: 'note' } | { kind: 'reminder' } | { kind: 'showing' } | { kind: 'selection' } | null
export type HubShowing = { id: string; number: string; showingAt: string }

const MAX_TALEP = 5

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'İşlem tamamlanamadı')
  return d
}

const offerPrice = (o: HubOffer) =>
  o.price == null ? 'Fiyat görüşülecek' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: o.currency, maximumFractionDigits: 0 }).format(Number(o.price))

const localInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const tomorrowAt10 = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(10, 0, 0, 0)
  return localInput(d)
}
const formatDue = (iso: string | null) => (iso ? new Date(iso).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Tarihsiz')

/* ---------- Talep (request) dialog, with optional exchange property ---------- */

function TalepDialog({ customerId, initial, offers, startWithTakas = false, onClose, onSaved }: { customerId: string; initial?: HubTalep; offers: HubOffer[]; startWithTakas?: boolean; onClose: () => void; onSaved: () => void }) {
  const [talep, setTalep] = useState<HubTalep>(() => (initial ? normalizeTalep(initial, initial.id) : defaultTalep(`yeni-${Date.now()}`)))
  const [takas, setTakas] = useState(startWithTakas)
  const [takasMode, setTakasMode] = useState<'new' | 'existing'>(offers.length ? 'existing' : 'new')
  const [existingOfferId, setExistingOfferId] = useState(offers[0]?.id || '')
  const [offer, setOffer] = useState<OfferDraft>(() => emptyOfferDraft(customerId))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const formId = useId()
  const linkedOffer = initial?.takasTeklifId ? offers.find((o) => o.id === initial.takasTeklifId) : undefined
  const changeOffer = <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => setOffer((d) => ({ ...d, [key]: value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (initial) await send(`/api/customers/${customerId}/talepler`, 'PUT', { talep: { ...talep, id: initial.id } })
      else
        await send(`/api/customers/${customerId}/talepler`, 'POST', {
          talep,
          ...(takas && takasMode === 'existing' && existingOfferId ? { takasTeklifId: existingOfferId } : {}),
          ...(takas && takasMode === 'new' ? { takasTeklif: offerPayload(offer) } : {}),
        })
      toast.success(initial ? 'Talep güncellendi' : takas ? 'Talep ve takas mülkü kaydedildi' : 'Talep eklendi')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} size="lg" centered scrollable backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>{initial ? 'Talebi düzenle' : 'Müşteri ne arıyor?'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <TalepCard index={0} talep={talep} onChange={(t) => setTalep(t as HubTalep)} onRemove={() => {}} canRemove={false} embedded />
            {initial ? (
              linkedOffer && (
                <Alert variant="info" className="mt-3 mb-0">
                  Takas: karşılığında <strong>{linkedOffer.title}</strong> veriyor.
                </Alert>
              )
            ) : (
              <div className="border rounded p-3 mt-3">
                <Form.Check
                  type="switch"
                  id={`${formId}-takas`}
                  label="Karşılığında kendi mülkünü veriyor (takas)"
                  checked={takas}
                  onChange={(e) => setTakas(e.target.checked)}
                />
                {takas && (
                  <div className="mt-3">
                    {offers.length > 0 && (
                      <div className="d-flex flex-wrap gap-3 mb-3">
                        <Form.Check type="radio" id={`${formId}-existing`} name={`${formId}-mode`} label="Kayıtlı mülklerinden seç" checked={takasMode === 'existing'} onChange={() => setTakasMode('existing')} />
                        <Form.Check type="radio" id={`${formId}-new`} name={`${formId}-mode`} label="Yeni mülk gir" checked={takasMode === 'new'} onChange={() => setTakasMode('new')} />
                      </div>
                    )}
                    {takasMode === 'existing' && offers.length > 0 ? (
                      <Form.Select aria-label="Takasa verilecek mülk" value={existingOfferId} onChange={(e) => setExistingOfferId(e.target.value)}>
                        {offers.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.title} · {[o.district, o.city].filter(Boolean).join(', ')}
                          </option>
                        ))}
                      </Form.Select>
                    ) : (
                      <>
                        <PropertyOfferFields draft={offer} onChange={changeOffer} simple />
                        <div className="mt-3">
                          <OfferPhotos draft={offer} onChange={(photos) => changeOffer('photos', photos)} onBusy={setBusy} />
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : initial ? 'Değişiklikleri kaydet' : 'Talebi kaydet'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

/* ---------- Offered property dialog, with optional exchange request ---------- */

function OfferDialog({ customerId, onClose, onSaved }: { customerId: string; onClose: () => void; onSaved: () => void }) {
  const [offer, setOffer] = useState<OfferDraft>(() => emptyOfferDraft(customerId))
  const [takas, setTakas] = useState(false)
  const [talep, setTalep] = useState<TalepItem>(() => defaultTalep(`yeni-${Date.now()}`))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const formId = useId()
  const change = <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => setOffer((d) => ({ ...d, [key]: value }))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      // With takas both records are written in one transaction on the server.
      if (takas) await send(`/api/customers/${customerId}/talepler`, 'POST', { talep, takasTeklif: offerPayload(offer) })
      else await send('/api/crm/property-offers', 'POST', { ...offerPayload(offer), customerId })
      toast.success(takas ? 'Mülk ve takasta aradığı kaydedildi' : 'Sunduğu mülk kaydedildi')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} size="lg" centered scrollable backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Müşterinin sunduğu mülk</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <PropertyOfferFields draft={offer} onChange={change} simple />
            <div className="mt-3">
              <OfferPhotos draft={offer} onChange={(photos) => change('photos', photos)} onBusy={setBusy} />
            </div>
            <div className="border rounded p-3">
              <Form.Check
                type="switch"
                id={`${formId}-takas`}
                label="Takas: karşılığında başka bir mülk arıyor"
                checked={takas}
                onChange={(e) => setTakas(e.target.checked)}
              />
              {takas && (
                <div className="mt-3">
                  <p className="small text-muted">Karşılığında ne arıyor?</p>
                  <TalepCard index={0} talep={talep} onChange={setTalep} onRemove={() => {}} canRemove={false} embedded />
                </div>
              )}
            </div>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Mülkü kaydet'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

/* ---------- Call / visit note ---------- */

const NOTE_PRESETS = ['Aradım, ulaşılamadı', 'Telefonda görüştük', 'Ofiste görüştük', 'Mülk gösterildi', 'Teklif iletildi']

function NoteDialog({ customerId, onClose, onSaved }: { customerId: string; onClose: () => void; onSaved: () => void }) {
  const [text, setText] = useState('')
  const [date, setDate] = useState(() => localInput(new Date()).slice(0, 10))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const formId = useId()

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return setError('Not yazın veya hazır seçeneklerden birini seçin.')
    setBusy(true)
    setError('')
    try {
      await send(`/api/customers/${customerId}/notlar`, 'POST', { text, date })
      toast.success('Not eklendi')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Görüşme notu</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {NOTE_PRESETS.map((p) => (
                <Button key={p} type="button" size="sm" variant="outline-secondary" onClick={() => setText((t) => (t ? `${t} ${p}` : p))}>
                  {p}
                </Button>
              ))}
            </div>
            <Form.Group className="mb-3" controlId={`${formId}-text`}>
              <Form.Label>Ne konuşuldu?</Form.Label>
              <Form.Control as="textarea" rows={4} maxLength={4000} value={text} onChange={(e) => { setText(e.target.value); setError('') }} placeholder="Bütçesini 4 milyona çıkarabilir, hafta sonu bakmak istiyor" autoFocus />
            </Form.Group>
            <Form.Group controlId={`${formId}-date`}>
              <Form.Label>Tarih</Form.Label>
              <Form.Control type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Form.Group>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Notu kaydet'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

/* ---------- Reminder (task assigned to me) ---------- */

const REMINDER_PRESETS: Array<[string, string]> = [
  ['Tekrar ara', 'Musteri Aramasi'],
  ['Mülk göster', 'Ev Gosterme'],
  ['Teklif durumunu sor', 'Musteri Aramasi'],
  ['Evrak hazırla', 'Sozlesme Hazirlama'],
]
const REMINDER_TYPES: Array<[string, string]> = [
  ['Musteri Aramasi', 'Müşteri araması'],
  ['Ev Gosterme', 'Ev gösterme'],
  ['Saha Ziyareti', 'Saha ziyareti'],
  ['Sozlesme Hazirlama', 'Sözleşme hazırlama'],
  ['Diger', 'Diğer'],
]

function ReminderDialog({ customerId, onClose, onSaved }: { customerId: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState('')
  const [taskType, setTaskType] = useState('Musteri Aramasi')
  const [due, setDue] = useState(tomorrowAt10)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const formId = useId()

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return setError('Ne yapılacağını yazın.')
    const dueDate = new Date(due)
    if (!due || !Number.isFinite(dueDate.getTime())) return setError('Tarih ve saat seçin.')
    setBusy(true)
    setError('')
    try {
      await send(`/api/customers/${customerId}/hatirlatma`, 'POST', { title, taskType, note, dueDate: dueDate.toISOString() })
      toast.success('Hatırlatma kuruldu; görevlerinize de eklendi')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Hatırlatma kur</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <div className="d-flex flex-wrap gap-2 mb-3">
              {REMINDER_PRESETS.map(([label, type]) => (
                <Button key={label} type="button" size="sm" variant={title === label ? 'primary' : 'outline-secondary'} onClick={() => { setTitle(label); setTaskType(type); setError('') }}>
                  {label}
                </Button>
              ))}
            </div>
            <Form.Group className="mb-3" controlId={`${formId}-title`}>
              <Form.Label>Ne yapılacak?</Form.Label>
              <Form.Control value={title} maxLength={200} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="Tekrar ara" />
            </Form.Group>
            <Row className="g-3 mb-3">
              <Col sm={6}>
                <Form.Group controlId={`${formId}-due`}>
                  <Form.Label>Ne zaman?</Form.Label>
                  <Form.Control type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId={`${formId}-type`}>
                  <Form.Label>İş türü</Form.Label>
                  <Form.Select value={taskType} onChange={(e) => setTaskType(e.target.value)}>
                    {REMINDER_TYPES.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group controlId={`${formId}-note`}>
              <Form.Label>Not (isteğe bağlı)</Form.Label>
              <Form.Control as="textarea" rows={2} maxLength={4000} value={note} onChange={(e) => setNote(e.target.value)} />
            </Form.Group>
            <p className="small text-muted mt-3 mb-0">Hatırlatma size atanır; zamanı gelince bildirim alırsınız.</p>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Hatırlatmayı kur'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

/* ---------- Profile hub ---------- */

export function QuickActionBar({ onOpen, canAddTalep }: { onOpen: (d: Dialog) => void; canAddTalep: boolean }) {
  return (
    <div className="d-grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
      <Button
        variant="primary"
        onClick={() => onOpen({ kind: 'talep' })}
        disabled={!canAddTalep}
        title={canAddTalep ? undefined : `En fazla ${MAX_TALEP} talep olabilir`}>
        <IconifyIcon icon="solar:magnifer-linear" className="me-1" /> Talep ekle
      </Button>
      <Button variant="outline-primary" onClick={() => onOpen({ kind: 'offer' })}>
        <IconifyIcon icon="solar:home-add-linear" className="me-1" /> Mülk sundu
      </Button>
      <Button variant="outline-primary" onClick={() => onOpen({ kind: 'note' })}>
        <IconifyIcon icon="solar:phone-calling-linear" className="me-1" /> Görüşme notu
      </Button>
      <Button variant="outline-primary" onClick={() => onOpen({ kind: 'reminder' })}>
        <IconifyIcon icon="solar:alarm-linear" className="me-1" /> Hatırlatma
      </Button>
      <Button variant="outline-primary" onClick={() => onOpen({ kind: 'selection' })}>
        <IconifyIcon icon="solar:share-linear" className="me-1" /> Seçki gönder
      </Button>
      <Button variant="outline-primary" onClick={() => onOpen({ kind: 'showing' })}>
        <IconifyIcon icon="solar:document-add-linear" className="me-1" /> Yer gösterme belgesi
      </Button>
    </div>
  )
}

export default function CustomerProfileHub({ customerId, customerName, customerPhone, talepler, timeline, offers, listings = [], tasks, matchCounts, showings, opening }: Props) {
  const router = useRouter()
  const [dialog, setDialog] = useState<Dialog>(() =>
    opening === 'mulk' ? { kind: 'offer' } : opening === 'talep' || opening === 'takas' ? { kind: 'talep', takas: opening === 'takas' } : null,
  )
  const close = () => {
    setDialog(null)
    if (opening) router.replace(`/customers/details?id=${encodeURIComponent(customerId)}`)
  }
  const saved = () => {
    setDialog(null)
    // Drop ?ac= so a refresh does not reopen the dialog.
    if (opening) router.replace(`/customers/details?id=${encodeURIComponent(customerId)}`)
    else router.refresh()
  }
  const offerById = new Map(offers.map((o) => [o.id, o]))
  const exchangeOfferIds = new Set(talepler.map((t) => t.takasTeklifId).filter(Boolean))
  const recentNotes = timeline.slice().sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 5)

  return (
    <>
      <Card className="border-0 shadow-sm mb-3">
        <CardBody>
          <QuickActionBar onOpen={setDialog} canAddTalep={talepler.length < MAX_TALEP} />
        </CardBody>
      </Card>

      <Row className="g-3 mb-3">
        <Col lg={5}>
          <Card className="border-0 shadow-sm h-100">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:magnifer-bold" className="me-2 text-primary" />
                Aradığı ({talepler.length})
              </CardTitle>
            </CardHeader>
            <CardBody className="py-2">
              {!talepler.length ? (
                <p className="text-muted small my-2">
                  Henüz talep yok. <Button variant="link" size="sm" className="p-0 align-baseline" onClick={() => setDialog({ kind: 'talep' })}>İlk talebi ekleyin</Button>
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {talepler.map((t) => {
                    const linked = t.takasTeklifId ? offerById.get(t.takasTeklifId) : undefined
                    return (
                      <li key={t.id} className="d-flex align-items-start gap-2 py-2 border-bottom">
                        <div className="flex-grow-1">
                          <div className="fw-medium">{talepSummary(t) || 'Kriter girilmemiş'}</div>
                          <div className="d-flex flex-wrap gap-1 mt-1">
                            {t.durum === 'Pasif' && <Badge bg="secondary">Pasif</Badge>}
                            {t.aciliyet && t.aciliyet !== 'normal' && <Badge bg="danger">{t.aciliyet}</Badge>}
                            {t.takasTeklifId && <Badge bg="warning" text="dark">Takas{linked ? `: ${linked.title}` : ''}</Badge>}
                            {matchCounts[t.id] > 0 && (
                              <Link href="/panel/crm/akilli-eslesme" className="badge bg-success-subtle text-success text-decoration-none">
                                {matchCounts[t.id]} uygun mülk
                              </Link>
                            )}
                          </div>
                          {t.aciklama && <div className="small text-muted mt-1">{t.aciklama}</div>}
                        </div>
                        <Button size="sm" variant="light" aria-label="Talebi düzenle" onClick={() => setDialog({ kind: 'talep', talep: t })}>
                          <IconifyIcon icon="solar:pen-2-broken" />
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardBody>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="border-0 shadow-sm h-100">
            <CardHeader className="bg-transparent border-bottom py-2 d-flex justify-content-between align-items-center">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:home-bold" className="me-2 text-primary" />
                Mülkleri ({offers.length + listings.length})
              </CardTitle>
              {offers.length > 0 && (
                <Link href={`/customers/details?id=${customerId}&section=offers`} className="small">
                  Tümünü yönet
                </Link>
              )}
            </CardHeader>
            <CardBody className="py-2">
              {listings.length > 0 && (
                <ul className="list-unstyled mb-2">
                  {listings.map((l) => (
                    <li key={l.id} className="py-2 border-bottom small">
                      <Link href={`/property/details/${l.id}`} className="fw-medium text-dark">
                        {l.title}
                      </Link>
                      <div className="text-muted">
                        {[l.kind, l.place, l.price].filter(Boolean).join(' · ')}
                      </div>
                      <Badge bg={l.archived ? 'secondary' : 'success'}>{l.archived ? 'Arşivde' : 'İlanda'}</Badge>
                    </li>
                  ))}
                </ul>
              )}
              {!offers.length ? (
                <p className="text-muted small my-2">
                  Satmak, kiraya vermek veya takasa vermek istediği mülk yok.{' '}
                  <Button variant="link" size="sm" className="p-0 align-baseline" onClick={() => setDialog({ kind: 'offer' })}>Mülk ekleyin</Button>
                </p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {offers.slice(0, 5).map((o) => (
                    <li key={o.id} className="d-flex gap-2 py-2 border-bottom">
                      {o.photo ? (
                        <img src={o.photo} alt="" width={48} height={48} className="rounded flex-shrink-0" style={{ objectFit: 'cover' }} />
                      ) : (
                        <div className="rounded bg-light-subtle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 48, height: 48 }}>
                          <IconifyIcon icon="solar:home-2-linear" className="text-muted" />
                        </div>
                      )}
                      <div className="flex-grow-1 small">
                        <div className="fw-medium">{o.title}</div>
                        <div className="text-muted">
                          {[o.district, o.city].filter(Boolean).join(', ')} · {offerPrice(o)}
                        </div>
                        <div className="d-flex flex-wrap gap-1 mt-1">
                          <Badge bg="light" text="dark">{OFFER_STATUSES[o.status] || o.status}</Badge>
                          {exchangeOfferIds.has(o.id) && <Badge bg="warning" text="dark">Takasa açık</Badge>}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </Col>

        <Col lg={3}>
          <Card className="border-0 shadow-sm h-100">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:history-bold" className="me-2 text-primary" />
                Son hareketler
              </CardTitle>
            </CardHeader>
            <CardBody className="py-2 small">
              {tasks.length > 0 && (
                <ul className="list-unstyled mb-2">
                  {tasks.slice(0, 3).map((t) => (
                    <li key={t.id} className="py-1">
                      <IconifyIcon icon="solar:alarm-linear" className="me-1 text-warning" />
                      <span className="text-warning-emphasis">{formatDue(t.dueDate)}</span> · {t.title.replace(`${customerName}: `, '')}
                    </li>
                  ))}
                </ul>
              )}
              {!recentNotes.length && !tasks.length ? (
                <p className="text-muted my-2">Henüz not veya hatırlatma yok.</p>
              ) : (
                <ul className="list-unstyled mb-0">
                  {recentNotes.map((e) => (
                    <li key={e.id || e.createdAt} className="border-start border-2 border-primary ps-2 mb-2">
                      <span className="text-muted">{[e.date, e.time].filter(Boolean).join(' ')}</span>
                      <div>{e.text}</div>
                    </li>
                  ))}
                </ul>
              )}
              {showings.length > 0 && (
                <div className="mt-2">
                  <div className="text-muted mb-1">Yer gösterme belgeleri</div>
                  {showings.slice(0, 4).map((s) => (
                    <a key={s.id} href={`/api/crm/showings/${s.id}/pdf`} target="_blank" rel="noopener noreferrer" className="d-block">
                      {s.number} · {new Date(s.showingAt).toLocaleDateString('tr-TR')}
                    </a>
                  ))}
                </div>
              )}
              <Link href={`/customers/details?id=${customerId}&section=tracking`} className="d-inline-block mt-1">
                Tüm görüşmeler ve satış
              </Link>
            </CardBody>
          </Card>
        </Col>
      </Row>

      {dialog?.kind === 'talep' && <TalepDialog customerId={customerId} initial={dialog.talep} offers={offers} startWithTakas={dialog.takas} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'offer' && <OfferDialog customerId={customerId} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'note' && <NoteDialog customerId={customerId} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'reminder' && <ReminderDialog customerId={customerId} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'selection' && <SelectionDialog customerId={customerId} customerName={customerName} phone={customerPhone} onClose={close} onSaved={saved} />}
      {dialog?.kind === 'showing' && <ShowingCertificateDialog customerId={customerId} customerName={customerName} onClose={close} onSaved={saved} />}
    </>
  )
}
