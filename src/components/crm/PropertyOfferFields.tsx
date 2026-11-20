'use client'
import { useId, useState } from 'react'
import { Alert, Button, Form, InputGroup } from 'react-bootstrap'
import dynamic from 'next/dynamic'
import { OFFER_TYPES, type OfferInput } from '@/lib/customer-property-offers'
import { PROPERTY_CATEGORIES } from '@/lib/property-taxonomy'
import { parseAddressToForm, reverseGeocode, searchAddress } from '@/lib/nominatim'

const PropertyMapOSM = dynamic(() => import('@/app/(admin)/property/add/components/PropertyMapOSM'), { ssr: false })
const KNOWN_TYPES = PROPERTY_CATEGORIES.flatMap((c) => c.types.map((t) => t.value))

// The property a customer offers (to sell, rent out or give in exchange).
// Shared by the offers list, the profile "Mülk sundu" action and the exchange (takas) step.

export type OfferDraft = Omit<OfferInput, 'price' | 'area'> & { price: string; area: string }

export const emptyOfferDraft = (customerId = ''): OfferDraft => ({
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
  latitude: null,
  longitude: null,
})

/** Body accepted by the offers API and by the exchange step of a customer request. */
export const offerPayload = (draft: OfferDraft) => ({
  ...draft,
  area: draft.area === '' ? null : Number(draft.area),
  price: draft.price || null,
})

export function Field({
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

const CURRENCY_SIGN: Record<string, string> = { TRY: '₺', USD: '$', EUR: '€', GBP: '£' }

/** "2500000" → "2,5 milyon ₺" so a missing or extra zero is obvious while typing. */
function moneyInWords(n: number, currency: string) {
  const sign = CURRENCY_SIGN[currency] ?? currency
  const fmt = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
  if (n >= 1_000_000_000) return `${fmt(n / 1_000_000_000)} milyar ${sign}`
  if (n >= 1_000_000) return `${fmt(n / 1_000_000)} milyon ${sign}`
  if (n >= 1_000) return `${fmt(n / 1_000)} bin ${sign}`
  return `${fmt(n)} ${sign}`
}

/**
 * Price input that shows thousands separators (1.250.000) while typing.
 * The draft keeps plain digits ("1250000"), which is what the API expects.
 */
export function MoneyField({
  label,
  value,
  currency,
  onChange,
  onCurrencyChange,
  placeholder = '',
}: {
  label: string
  value: string
  currency: string
  onChange: (v: string) => void
  onCurrencyChange: (v: string) => void
  placeholder?: string
}) {
  const id = useId()
  // Stored values may come back from the database as "2500000.00"; read them as numbers, not digit strings.
  const amount = value === '' ? null : Math.round(Number(value))
  const shown = amount != null && Number.isFinite(amount) ? amount.toLocaleString('tr-TR') : ''
  return (
    <Form.Group controlId={id} className="col-md-6">
      <Form.Label>{label}</Form.Label>
      <InputGroup>
        <Form.Control
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={shown}
          placeholder={placeholder}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)
            onChange(digits)
          }}
        />
        <Form.Select aria-label="Para birimi" value={currency} onChange={(e) => onCurrencyChange(e.target.value)} style={{ maxWidth: 100 }}>
          {['TRY', 'USD', 'EUR', 'GBP'].map((c) => (
            <option key={c} value={c}>
              {CURRENCY_SIGN[c]} {c}
            </option>
          ))}
        </Form.Select>
      </InputGroup>
      {amount != null && amount > 0 && <Form.Text className="text-muted">{moneyInWords(amount, currency)}</Form.Text>}
    </Form.Group>
  )
}

async function uploadPhoto(file: File): Promise<string> {
  const body = new FormData()
  body.append('file', file)
  const r = await fetch('/api/crm/property-offers/photos', { method: 'POST', body, cache: 'no-store' })
  const d = await r.json()
  if (!r.ok) throw new Error(d.error || 'Fotoğraf yüklenemedi')
  return d.url
}

export function OfferPhotos({ draft, onChange, onBusy }: { draft: OfferDraft; onChange: (photos: string[]) => void; onBusy?: (busy: boolean) => void }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  async function upload(files: File[]) {
    if (!files.length) return
    if (draft.photos.length + files.length > 20) return setError('En fazla 20 fotoğraf ekleyebilirsiniz.')
    if (files.some((f) => f.size > 10 * 1024 * 1024)) return setError('Her fotoğraf en fazla 10 MB olmalı.')
    setUploading(true)
    onBusy?.(true)
    setError('')
    let photos = draft.photos
    try {
      for (const file of files) {
        photos = [...photos, await uploadPhoto(file)]
        onChange(photos)
      }
    } catch (e) {
      setError(e instanceof Error ? `${e.message} Başarıyla yüklenen fotoğraflar korundu.` : 'Fotoğraf yüklenemedi')
    } finally {
      setUploading(false)
      onBusy?.(false)
    }
  }
  return (
    <>
      <h5>
        Fotoğraflar <span className="text-muted">({draft.photos.length}/20)</span>
      </h5>
      {error && <Alert variant="danger">{error}</Alert>}
      <Form.Control
        aria-label="Sunulan mülk fotoğrafları"
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        disabled={uploading || draft.photos.length >= 20}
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
                  onClick={() => onChange([url, ...draft.photos.filter((p) => p !== url)])}>
                  {i === 0 ? 'Kapak' : 'Kapak yap'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline-danger"
                  aria-label={`Fotoğraf ${i + 1} kaldır`}
                  onClick={() => onChange(draft.photos.filter((p) => p !== url))}>
                  Kaldır
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

/** Map position of the offered property: search by the typed address or click the map. */
function OfferLocation({ draft, onChange }: { draft: OfferDraft; onChange: <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => void }) {
  const hasPosition = draft.latitude != null && draft.longitude != null
  const [open, setOpen] = useState(hasPosition)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const position = hasPosition ? { lat: draft.latitude!, lng: draft.longitude! } : null

  const place = (lat: number, lng: number) => {
    onChange('latitude', lat)
    onChange('longitude', lng)
  }
  async function pick(lat: number, lng: number) {
    place(lat, lng)
    setMessage('')
    // Fill the place fields the advisor left empty; typed values are never overwritten.
    try {
      const found = await reverseGeocode(lat, lng)
      if (!found) return
      const parsed = parseAddressToForm(found)
      if (!draft.city && parsed.city) onChange('city', parsed.city)
      if (!draft.district && parsed.district) onChange('district', parsed.district)
      if (!draft.neighborhood && parsed.neighborhood) onChange('neighborhood', parsed.neighborhood)
    } catch {
      /* The pin is saved even when the address lookup is unavailable. */
    }
  }
  async function find() {
    const query = [draft.address, draft.neighborhood, draft.district, draft.city].filter(Boolean).join(', ')
    if (!query) return setMessage('Önce il, ilçe veya adres yazın.')
    setBusy(true)
    setMessage('')
    try {
      const results = await searchAddress(query, 'tr')
      if (!results?.length) return setMessage('Adres haritada bulunamadı. Haritaya tıklayarak işaretleyin.')
      place(parseFloat(results[0].lat), parseFloat(results[0].lon))
    } catch {
      setMessage('Adres aranamadı. Haritaya tıklayarak işaretleyin.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="col-12">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <Button type="button" size="sm" variant={open ? 'outline-secondary' : 'outline-primary'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Haritayı gizle' : hasPosition ? 'Haritadaki konumu göster' : 'Haritada konum seç'}
        </Button>
        {hasPosition ? <small className="text-success">Konum işaretlendi.</small> : <small className="text-muted">Konum işaretlenirse mülk haritada görünür.</small>}
      </div>
      {open && (
        <div className="mt-2">
          <div className="d-flex flex-wrap gap-2 mb-2">
            <Button type="button" size="sm" variant="outline-primary" disabled={busy} onClick={find}>
              {busy ? 'Aranıyor…' : 'Yazılan adresi haritada bul'}
            </Button>
            {hasPosition && (
              <Button
                type="button"
                size="sm"
                variant="link"
                onClick={() => {
                  onChange('latitude', null)
                  onChange('longitude', null)
                }}>
                Konumu kaldır
              </Button>
            )}
          </div>
          {message && <Alert variant="warning" className="py-2">{message}</Alert>}
          <PropertyMapOSM center={position ?? { lat: 37.8746, lng: 32.4932 }} markerPosition={position} onMapClick={pick} height={280} />
          <small className="text-muted">Haritaya tıklayarak mülkün yerini işaretleyin.</small>
        </div>
      )}
    </div>
  )
}

/**
 * Property details. `simple` shows what is needed to record the offer; the rest
 * (parcel, address, currency, description) opens on demand and is never lost.
 */
export default function PropertyOfferFields({
  draft,
  onChange,
  simple = false,
  allowExchangeType = true,
}: {
  draft: OfferDraft
  onChange: <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => void
  simple?: boolean
  allowExchangeType?: boolean
}) {
  const formId = useId()
  const hasExtra = Boolean(draft.parcel || draft.address || draft.description)
  const [showMore, setShowMore] = useState(!simple || hasExtra)
  return (
    <div className="row g-3">
      <Field label="Mülk başlığı" required wide value={draft.title} onChange={(v) => onChange('title', v)} placeholder="Yazır’da 3+1 daire" />
      {allowExchangeType && (
        <Form.Group className="col-md-6" controlId={`${formId}-transaction`}>
          <Form.Label>İşlem</Form.Label>
          <Form.Select value={draft.transactionType} onChange={(e) => onChange('transactionType', e.target.value as OfferDraft['transactionType'])}>
            <option value="SALE">Satılık</option>
            <option value="RENT">Kiralık</option>
          </Form.Select>
        </Form.Group>
      )}
      <Form.Group className="col-md-6" controlId={`${formId}-type`}>
        <Form.Label>Mülk türü</Form.Label>
        <Form.Select value={draft.propertyType} onChange={(e) => onChange('propertyType', e.target.value)}>
          {/* Older records use a shorter list; their value stays selectable. */}
          {!KNOWN_TYPES.includes(draft.propertyType) && (OFFER_TYPES as readonly string[]).includes(draft.propertyType) && <option>{draft.propertyType}</option>}
          {PROPERTY_CATEGORIES.map((category) => (
            <optgroup key={category.key} label={category.label}>
              {category.types.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </optgroup>
          ))}
        </Form.Select>
      </Form.Group>
      <Field label="İl / bölge" required value={draft.city} onChange={(v) => onChange('city', v)} maxLength={100} />
      <Field label="İlçe" value={draft.district} onChange={(v) => onChange('district', v)} maxLength={100} />
      <Field label="Mahalle / mevki" value={draft.neighborhood} onChange={(v) => onChange('neighborhood', v)} maxLength={150} />
      <MoneyField
        label={draft.transactionType === 'RENT' ? 'İstenen aylık kira' : 'İstenen fiyat / değeri'}
        value={draft.price}
        currency={draft.currency}
        onChange={(v) => onChange('price', v)}
        onCurrencyChange={(v) => onChange('currency', v)}
        placeholder="Örn. 2.500.000 — bilinmiyorsa boş"
      />
      <Field label="Brüt alan (m²)" type="number" value={draft.area} onChange={(v) => onChange('area', v)} />
      <Field label="Oda sayısı" value={draft.rooms} onChange={(v) => onChange('rooms', v)} maxLength={40} placeholder="Örn. 3+1" />
      <OfferLocation draft={draft} onChange={onChange} />
      {simple && (
        <div className="col-12">
          <Button type="button" variant="link" className="px-0" aria-expanded={showMore} onClick={() => setShowMore((v) => !v)}>
            {showMore ? 'Ek bilgileri gizle' : 'Ada/parsel, açık adres, özellikler…'}
          </Button>
        </div>
      )}
      {showMore && (
        <>
          <Field label="Ada / parsel" value={draft.parcel} onChange={(v) => onChange('parcel', v)} maxLength={100} />
          <Field label="Açık adres" wide value={draft.address} onChange={(v) => onChange('address', v)} maxLength={1000} />
          <Field
            label="Mülkün özellikleri"
            wide
            type="textarea"
            value={draft.description}
            onChange={(v) => onChange('description', v)}
            maxLength={10000}
            placeholder="Kat, bina yaşı, cephe, kullanım durumu, tapu bilgisi…"
          />
        </>
      )}
    </div>
  )
}
