'use client'

import { useEffect, useId, useState } from 'react'
import { Alert, Button, Form } from 'react-bootstrap'

// Records a sale in one step: buyer, price, commission and the advisor(s) who made the sale.
// Used in the "Satıldı" dialog on the listing pages and at the top of the sales centre.

type Customer = { id: string; adSoyad: string; telefon?: string | null; firmaAdi?: string | null }
type Member = { id: string; firstName: string | null; lastName: string | null; email: string; isActive: boolean }
type Seller = { userId: string; share: string }

const memberName = (m: Member) => [m.firstName, m.lastName].filter(Boolean).join(' ') || m.email
const digits = (value: string) => value.replace(/[^\d]/g, '')
const grouped = (value: string) => (value ? Number(value).toLocaleString('tr-TR') : '')

/** Whole-lira amount input shown with thousands separators (1.250.000). */
function Amount({ id, label, value, onChange, required = false, placeholder = '0' }: { id: string; label: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string }) {
  return (
    <Form.Group controlId={id}>
      <Form.Label>{label}</Form.Label>
      <Form.Control inputMode="numeric" required={required} placeholder={placeholder} value={grouped(value)} onChange={(e) => onChange(digits(e.target.value))} />
    </Form.Group>
  )
}

export default function SaleForm({
  propertyId,
  currency = 'TRY',
  defaultPrice,
  defaultSellerId,
  onDone,
  onCancel,
}: {
  propertyId: string
  currency?: string
  defaultPrice?: number | null
  defaultSellerId?: string | null
  onDone: () => void
  onCancel?: () => void
}) {
  const formId = useId()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Customer[]>([])
  const [searching, setSearching] = useState(false)
  const [buyer, setBuyer] = useState<Customer | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [price, setPrice] = useState(defaultPrice ? String(Math.round(defaultPrice)) : '')
  const [commission, setCommission] = useState('')
  const [sellers, setSellers] = useState<Seller[]>([{ userId: defaultSellerId || '', share: '' }])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/users', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((list: Member[]) => setMembers(Array.isArray(list) ? list.filter((m) => m.isActive) : []))
      .catch(() => setMembers([]))
  }, [])

  // Buyer search: type a name or phone, pick from the list.
  useEffect(() => {
    if (buyer || query.trim().length < 2) {
      setResults([])
      return
    }
    const controller = new AbortController()
    setSearching(true)
    const timer = setTimeout(() => {
      fetch(`/api/customers?q=${encodeURIComponent(query.trim())}`, { cache: 'no-store', signal: controller.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then((list: Customer[]) => setResults(Array.isArray(list) ? list.slice(0, 8) : []))
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, buyer])

  const sellerTotal = sellers.reduce((sum, s) => sum + Number(s.share || 0), 0)
  const companyShare = Number(commission || 0) - sellerTotal
  const setSeller = (index: number, change: Partial<Seller>) => setSellers((rows) => rows.map((row, i) => (i === index ? { ...row, ...change } : row)))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    e.stopPropagation()
    if (!buyer) return setError('Alıcı müşteriyi arayıp seçin.')
    if (!Number(price)) return setError('Satış bedelini yazın.')
    if (sellers.some((s) => !s.userId)) return setError('Satışı yapan danışmanı seçin.')
    if (new Set(sellers.map((s) => s.userId)).size !== sellers.length) return setError('Aynı danışman iki kez seçilmiş.')
    if (companyShare < 0) return setError('Danışman payları toplam komisyonu aşıyor.')
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/crm/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'SELL',
          propertyId,
          customerId: buyer.id,
          agreedPrice: price,
          commissionTotal: commission || '0',
          sellers: sellers.map((s) => ({ userId: s.userId, share: s.share || '0' })),
        }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Satış kaydedilemedi')
      onDone()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Satış kaydedilemedi')
      setBusy(false)
    }
  }

  return (
    <Form onSubmit={save}>
      {error && <Alert variant="danger">{error}</Alert>}
      <fieldset disabled={busy}>
        <Form.Group className="mb-3" controlId={`${formId}-buyer`}>
          <Form.Label>Kime satıldı? (alıcı müşteri)</Form.Label>
          {buyer ? (
            <div className="border rounded px-3 py-2 d-flex justify-content-between align-items-center gap-2">
              <span>
                <strong>{buyer.adSoyad}</strong>
                {buyer.telefon ? <span className="text-muted"> · {buyer.telefon}</span> : null}
              </span>
              <Button type="button" variant="link" size="sm" className="p-0" onClick={() => setBuyer(null)}>
                Değiştir
              </Button>
            </div>
          ) : (
            <>
              <Form.Control autoComplete="off" placeholder="Müşteri adı veya telefonu yazın…" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query.trim().length >= 2 && (
                <div className="list-group mt-1">
                  {results.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      className="list-group-item list-group-item-action py-2"
                      onClick={() => {
                        setBuyer(c)
                        setQuery('')
                      }}>
                      {c.adSoyad}
                      {c.telefon ? <span className="text-muted"> · {c.telefon}</span> : null}
                    </button>
                  ))}
                  {!results.length && (
                    <div className="list-group-item small text-muted">
                      {searching ? 'Aranıyor…' : (
                        <>
                          Müşteri bulunamadı.{' '}
                          <a href="/customers/add" target="_blank" rel="noreferrer">
                            Yeni müşteri ekleyip
                          </a>{' '}
                          tekrar arayın.
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </Form.Group>

        <div className="row g-3 mb-3">
          <div className="col-sm-6">
            <Amount id={`${formId}-price`} label={`Satış bedeli (${currency})`} value={price} onChange={setPrice} required placeholder="Örn: 6.000.000" />
          </div>
          <div className="col-sm-6">
            <Amount id={`${formId}-commission`} label={`Toplam komisyon (${currency})`} value={commission} onChange={setCommission} />
          </div>
        </div>

        <div className="mb-2 fw-medium">Satışı yapan danışman(lar) ve payları</div>
        {sellers.map((seller, index) => (
          <div className="row g-2 mb-2 align-items-center" key={index}>
            <div className="col-7">
              <Form.Select aria-label={`${index + 1}. danışman`} value={seller.userId} onChange={(e) => setSeller(index, { userId: e.target.value })}>
                <option value="">Danışman seçin</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id} disabled={sellers.some((s, i) => i !== index && s.userId === m.id)}>
                    {memberName(m)}
                  </option>
                ))}
              </Form.Select>
            </div>
            <div className="col-4">
              <Form.Control aria-label={`${index + 1}. danışmanın payı`} inputMode="numeric" placeholder="Payı" value={grouped(seller.share)} onChange={(e) => setSeller(index, { share: digits(e.target.value) })} />
            </div>
            <div className="col-1 text-end">
              {sellers.length > 1 && (
                <Button type="button" variant="link" className="p-0 text-danger" aria-label="Danışmanı kaldır" onClick={() => setSellers((rows) => rows.filter((_, i) => i !== index))}>
                  ✕
                </Button>
              )}
            </div>
          </div>
        ))}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <Button type="button" size="sm" variant="outline-primary" disabled={sellers.length >= 6} onClick={() => setSellers((rows) => [...rows, { userId: '', share: '' }])}>
            + Danışman ekle
          </Button>
          <span className={`small ${companyShare < 0 ? 'text-danger' : 'text-muted'}`}>
            Danışmanlara: {sellerTotal.toLocaleString('tr-TR')} · Şirkete kalan: {companyShare.toLocaleString('tr-TR')} {currency}
          </span>
        </div>

        <div className="d-flex justify-content-end gap-2">
          {onCancel && (
            <Button type="button" variant="secondary" onClick={onCancel}>
              Vazgeç
            </Button>
          )}
          <Button type="submit" variant="success">
            {busy ? 'Kaydediliyor…' : 'Satışı kaydet'}
          </Button>
        </div>
      </fieldset>
    </Form>
  )
}
