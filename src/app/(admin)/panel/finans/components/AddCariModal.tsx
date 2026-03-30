'use client'

import { useState } from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Props = { show: boolean; onHide: () => void; onSuccess: (created?: { id: string; name: string }) => void }

export default function AddCariModal({ show, onHide, onSuccess }: Props) {
  const [name, setName] = useState('')
  const [type, setType] = useState('Diger')
  const [vknTckn, setVknTckn] = useState('')
  const [vergiDairesi, setVergiDairesi] = useState('')
  const [address, setAddress] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [description, setDescription] = useState('')
  const [iban, setIban] = useState('')
  const [defaultCurrency, setDefaultCurrency] = useState('TRY')
  const [riskLimit, setRiskLimit] = useState('')
  const [defaultDueDays, setDefaultDueDays] = useState('')
  const [defaultVatProfile, setDefaultVatProfile] = useState('')
  const [defaultTevkifat, setDefaultTevkifat] = useState('')
  const [status, setStatus] = useState('ACTIVE')
  const [saving, setSaving] = useState(false)

  const reset = () => {
    setName('')
    setVknTckn('')
    setVergiDairesi('')
    setAddress('')
    setPhone('')
    setEmail('')
    setDescription('')
    setIban('')
    setRiskLimit('')
    setDefaultDueDays('')
    setDefaultVatProfile('')
    setDefaultTevkifat('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      toast.warning('Cari adı/unvan girin')
      return
    }
    setSaving(true)
    fetch('/api/finans/caris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        type,
        vknTckn: vknTckn || undefined,
        vergiDairesi: vergiDairesi || undefined,
        address: address || undefined,
        phone: phone || undefined,
        email: email || undefined,
        description: description || undefined,
        status,
        iban: iban || undefined,
        defaultCurrency: defaultCurrency || 'TRY',
        riskLimit: riskLimit ? Number(riskLimit) : undefined,
        defaultDueDays: defaultDueDays ? Number(defaultDueDays) : undefined,
        defaultVatProfile: defaultVatProfile || undefined,
        defaultTevkifat: defaultTevkifat ? Number(defaultTevkifat) : undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        onSuccess(data.id != null ? { id: data.id, name: data.name } : undefined)
        reset()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  return (
    <Modal show={show} onHide={onHide} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>Muhasebe cari ekle</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <p className="text-muted small mb-3">
            Bu cari sadece kasa/finans modülünde kullanılır (muhasebe havuzu). CRM müşterileri ayrı listededir.
          </p>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Ad / Unvan *</Form.Label>
                <Form.Control
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Firma adı veya ad soyad"
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Cari tipi</Form.Label>
                <Form.Select value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="Musteri">Müşteri</option>
                  <option value="Tedarikci">Tedarikçi</option>
                  <option value="Personel">Personel</option>
                  <option value="ResmiKurum">Resmi Kurum</option>
                  <option value="Diger">Diğer</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>VKN / TCKN *</Form.Label>
                <Form.Control
                  value={vknTckn}
                  onChange={(e) => setVknTckn(e.target.value)}
                  placeholder="Vergi no veya TC kimlik"
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Vergi dairesi *</Form.Label>
                <Form.Control value={vergiDairesi} onChange={(e) => setVergiDairesi(e.target.value)} required />
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-2">
            <Form.Label>Adres *</Form.Label>
            <Form.Control value={address} onChange={(e) => setAddress(e.target.value)} required />
          </Form.Group>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Telefon *</Form.Label>
                <Form.Control value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>E-posta *</Form.Label>
                <Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-2">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control as="textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Form.Group>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>IBAN (opsiyonel)</Form.Label>
                <Form.Control value={iban} onChange={(e) => setIban(e.target.value)} placeholder="TR00 0000..." />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Para birimi</Form.Label>
                <Form.Select value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)}>
                  <option value="TRY">TRY</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Risk limiti (opsiyonel)</Form.Label>
                <Form.Control type="number" min={0} step={0.01} value={riskLimit} onChange={(e) => setRiskLimit(e.target.value)} placeholder="0" />
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Varsayılan vade (gün)</Form.Label>
                <Form.Control type="number" min={0} value={defaultDueDays} onChange={(e) => setDefaultDueDays(e.target.value)} placeholder="30" />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Varsayılan KDV profili</Form.Label>
                <Form.Control value={defaultVatProfile} onChange={(e) => setDefaultVatProfile(e.target.value)} placeholder="Örn: %18" />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Varsayılan tevkifat (%)</Form.Label>
                <Form.Control type="number" min={0} max={100} step={0.1} value={defaultTevkifat} onChange={(e) => setDefaultTevkifat(e.target.value)} placeholder="0" />
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-2">
            <Form.Label>Cari durumu</Form.Label>
            <Form.Select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ACTIVE">Aktif</option>
              <option value="BLOCKED">Bloke</option>
              <option value="LEGAL_PROCESS">Hukuki süreç</option>
              <option value="BLACKLISTED">Kara liste</option>
            </Form.Select>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>
            İptal
          </Button>
          <Button variant="primary" type="submit" disabled={saving}>
            {saving ? 'Ekleniyor...' : 'Ekle'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
