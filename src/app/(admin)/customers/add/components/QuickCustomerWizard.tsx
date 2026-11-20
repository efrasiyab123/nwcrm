'use client'

import DuplicatePhoneHint from '@/components/crm/DuplicatePhoneHint'
import { useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Alert, Button, Card, CardBody, Col, Form, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

// Two short steps instead of the full form: who is it, and what do they want?
// After saving, the profile opens with the matching dialog (request, property or exchange).

const INTENTS = [
  { key: 'talep', label: 'Ev / yer arıyor', hint: 'Alıcı veya kiracı', icon: 'solar:magnifer-linear' },
  { key: 'mulk', label: 'Mülkünü satıyor / kiraya veriyor', hint: 'Mal sahibi', icon: 'solar:home-add-linear' },
  { key: 'takas', label: 'Takas istiyor', hint: 'Mülkünü verip başka yer arıyor', icon: 'solar:transfer-horizontal-linear' },
  { key: 'bilgi', label: 'Sadece kişiyi kaydet', hint: 'İhtiyacını sonra eklerim', icon: 'solar:user-plus-linear' },
] as const
type Intent = (typeof INTENTS)[number]['key']

const SOURCES = ['Telefon', 'Ofise geldi', 'Sahibinden', 'Hepsiemlak', 'Instagram', 'Referans', 'Web sitesi']

export default function QuickCustomerWizard() {
  const router = useRouter()
  const formId = useId()
  const [adSoyad, setAdSoyad] = useState('')
  const [telefon, setTelefon] = useState('')
  const [email, setEmail] = useState('')
  const [kaynak, setKaynak] = useState('')
  const [intent, setIntent] = useState<Intent>('talep')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!adSoyad.trim()) return setError('Ad soyad yazın.')
    // Telefon zorunlu değil; yazıldıysa eksik rakamlı olmasın.
    const digits = telefon.replace(/\D/g, '')
    if (digits && digits.length < 10) return setError('Telefon numarası eksik görünüyor. Düzeltin ya da boş bırakın.')
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tip: 'Kisi', durum: 'Aktif', adSoyad, telefon, email, kaynak, talepler: [], timeline: [] }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Müşteri kaydedilemedi')
      const next = intent === 'bilgi' ? '' : `&ac=${intent}`
      router.push(`/customers/details?id=${encodeURIComponent(d.customer.id)}${next}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Müşteri kaydedilemedi')
      setBusy(false)
    }
  }

  return (
    <Card className="border-0 shadow-sm mx-auto" style={{ maxWidth: 760 }}>
      <CardBody className="p-4">
        <Form id={formId} onSubmit={save} noValidate>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <h5 className="mb-3">1. Kim?</h5>
            <Row className="g-3 mb-4">
              <Col md={6}>
                <Form.Group controlId={`${formId}-name`}>
                  <Form.Label>Ad soyad *</Form.Label>
                  <Form.Control value={adSoyad} maxLength={200} onChange={(e) => { setAdSoyad(e.target.value); setError('') }} autoFocus />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId={`${formId}-phone`}>
                  <Form.Label>Telefon</Form.Label>
                  <Form.Control type="tel" inputMode="tel" value={telefon} maxLength={30} placeholder="0532 000 00 00" onChange={(e) => { setTelefon(e.target.value); setError('') }} />
                  <DuplicatePhoneHint phone={telefon} />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId={`${formId}-email`}>
                  <Form.Label>E-posta</Form.Label>
                  <Form.Control type="email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
                </Form.Group>
              </Col>
              {(!telefon.trim() || !email.trim()) && (
                <Col xs={12}>
                  <div className="alert alert-warning py-2 mb-0 small">
                    Hatırlatma: {[!telefon.trim() && 'telefon', !email.trim() && 'e-posta'].filter(Boolean).join(' ve ')} girilmedi. Kayıt yine de yapılır; müşteri kartından sonradan ekleyebilirsiniz.
                  </div>
                </Col>
              )}
              <Col md={6}>
                <Form.Group controlId={`${formId}-source`}>
                  <Form.Label>Nereden geldi?</Form.Label>
                  <Form.Control list={`${formId}-sources`} value={kaynak} maxLength={100} onChange={(e) => setKaynak(e.target.value)} placeholder="Telefon" />
                  <datalist id={`${formId}-sources`}>
                    {SOURCES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </Form.Group>
              </Col>
            </Row>

            <h5 className="mb-3">2. Ne istiyor?</h5>
            <div className="d-grid gap-2 mb-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }} role="radiogroup" aria-label="Müşterinin isteği">
              {INTENTS.map((item) => (
                <Button
                  key={item.key}
                  type="button"
                  role="radio"
                  aria-checked={intent === item.key}
                  variant={intent === item.key ? 'primary' : 'outline-secondary'}
                  className="text-start py-3"
                  onClick={() => setIntent(item.key)}>
                  <IconifyIcon icon={item.icon} className="fs-20 d-block mb-1" />
                  <span className="d-block fw-medium">{item.label}</span>
                  <small className={intent === item.key ? 'opacity-75' : 'text-muted'}>{item.hint}</small>
                </Button>
              ))}
            </div>

            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <Link href="/customers/add?tam=1" className="small">
                Tüm alanlarla ekle (TC, vergi, adres, etiketler…)
              </Link>
              <Button type="submit" size="lg" disabled={busy}>
                {busy ? 'Kaydediliyor…' : intent === 'bilgi' ? 'Müşteriyi kaydet' : 'Kaydet ve devam et'}
              </Button>
            </div>
          </fieldset>
        </Form>
      </CardBody>
    </Card>
  )
}
