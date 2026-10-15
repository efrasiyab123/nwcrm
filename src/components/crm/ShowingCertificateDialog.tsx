'use client'

import { useEffect, useId, useState } from 'react'
import { Alert, Badge, Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import SignaturePad from './SignaturePad'

type Option = { id: string; title: string }

const nowLocal = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

/** Fill in on the phone during the visit; the customer signs on screen and the PDF opens. */
export default function ShowingCertificateDialog({ customerId, customerName, onClose, onSaved }: { customerId: string; customerName: string; onClose: () => void; onSaved: () => void }) {
  const formId = useId()
  const [q, setQ] = useState('')
  const [options, setOptions] = useState<Option[]>([])
  const [picked, setPicked] = useState<Option[]>([])
  const [showingAt, setShowingAt] = useState(nowLocal)
  const [customerTc, setCustomerTc] = useState('')
  const [serviceFee, setServiceFee] = useState('')
  const [notes, setNotes] = useState('')
  const [customerSignature, setCustomerSignature] = useState<string | null>(null)
  const [advisorSignature, setAdvisorSignature] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/crm/meeting-options?type=property&ag=1&q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : []))
        .then(setOptions)
        .catch(() => {})
    }, 250)
    return () => {
      clearTimeout(t)
      controller.abort()
    }
  }, [q])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!picked.length) return setError('Gösterilen ilanı seçin.')
    if (!customerSignature) return setError('Müşterinin imzası gerekli.')
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/customers/${customerId}/yer-gosterme`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyIds: picked.map((p) => p.id), showingAt: new Date(showingAt).toISOString(), customerTc, serviceFee, notes, customerSignature, advisorSignature }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Belge kaydedilemedi')
      toast.success(`Belge ${d.certificate.number} kaydedildi`)
      window.open(`/api/crm/showings/${d.certificate.id}/pdf`, '_blank', 'noopener')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Belge kaydedilemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} size="lg" centered scrollable backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Yer gösterme belgesi · {customerName}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <Form.Group className="mb-3" controlId={`${formId}-search`}>
              <Form.Label>Gösterilen ilanlar *</Form.Label>
              <div className="d-flex flex-wrap gap-1 mb-2">
                {picked.map((p) => (
                  <Badge key={p.id} bg="primary" className="d-flex align-items-center gap-1 fw-normal">
                    {p.title}
                    <button type="button" className="btn-close btn-close-white" style={{ fontSize: 8 }} aria-label={`${p.title} kaldır`} onClick={() => setPicked(picked.filter((x) => x.id !== p.id))} />
                  </Badge>
                ))}
              </div>
              <Form.Control placeholder="İlan adıyla ara" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="list-group mt-1 overflow-auto" style={{ maxHeight: 160 }}>
                {options
                  .filter((o) => !picked.some((p) => p.id === o.id))
                  .slice(0, 8)
                  .map((o) => (
                    <button key={o.id} type="button" className="list-group-item list-group-item-action py-1 small" onClick={() => setPicked([...picked, o].slice(0, 10))}>
                      {o.title}
                    </button>
                  ))}
              </div>
            </Form.Group>
            <Row className="g-3 mb-3">
              <Col sm={6}>
                <Form.Group controlId={`${formId}-at`}>
                  <Form.Label>Gösterim zamanı</Form.Label>
                  <Form.Control type="datetime-local" value={showingAt} onChange={(e) => setShowingAt(e.target.value)} />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId={`${formId}-tc`}>
                  <Form.Label>Müşteri T.C. kimlik no</Form.Label>
                  <Form.Control inputMode="numeric" maxLength={11} value={customerTc} onChange={(e) => setCustomerTc(e.target.value.replace(/\D/g, ''))} placeholder="Kayıtlıysa boş bırakın" />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId={`${formId}-fee`}>
                  <Form.Label>Hizmet bedeli</Form.Label>
                  <Form.Control value={serviceFee} maxLength={200} onChange={(e) => setServiceFee(e.target.value)} placeholder="Örn. satış bedelinin %2'si + KDV" />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId={`${formId}-notes`}>
                  <Form.Label>Not</Form.Label>
                  <Form.Control value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
                </Form.Group>
              </Col>
            </Row>
            <Row className="g-3">
              <Col md={6}>
                <SignaturePad label="Müşteri imzası *" onChange={setCustomerSignature} />
              </Col>
              <Col md={6}>
                <SignaturePad label="Danışman imzası" onChange={setAdvisorSignature} />
              </Col>
            </Row>
            <p className="small text-muted mt-3 mb-0">
              Kayıt sonrası PDF açılır ve gösterim, müşteri geçmişine ve görüşmelere eklenir. Belge metni şablondur; hukuki uygunluğu ofisinizin avukatına kontrol ettirin.
            </p>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Kaydediliyor…' : 'Belgeyi kaydet ve PDF aç'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
