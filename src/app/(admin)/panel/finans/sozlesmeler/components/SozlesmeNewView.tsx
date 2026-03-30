'use client'

import { useState, useEffect } from 'react'
import { Card, Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

const CONTRACT_TYPES = [
  { value: 'KIRA', label: 'Kira Sözleşmesi' },
  { value: 'HIZMET', label: 'Hizmet Sözleşmesi' },
  { value: 'SATIS', label: 'Satış / Ön Protokol' },
  { value: 'KOMISYON', label: 'Komisyon / Prim' },
  { value: 'TASERON', label: 'Taşeron / Tedarik' },
  { value: 'ISCILIK', label: 'İşçilik / Freelance' },
  { value: 'DIGER', label: 'Diğer' },
]

const BILLING_PERIODS = [
  { value: 'TEK_SEFER', label: 'Tek sefer' },
  { value: 'AYLIK', label: 'Aylık' },
  { value: '3_AYLIK', label: '3 aylık' },
  { value: 'YILLIK', label: 'Yıllık' },
  { value: 'MILESTONE', label: 'Hakediş (milestone)' },
]

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Taslak' },
  { value: 'SENT_FOR_SIGNATURE', label: 'İmza Bekliyor' },
  { value: 'SIGNED', label: 'İmzalı' },
  { value: 'ACTIVE', label: 'Aktif' },
  { value: 'SUSPENDED', label: 'Askıda' },
  { value: 'TERMINATED', label: 'Feshedildi' },
  { value: 'EXPIRED', label: 'Süresi Doldu' },
]

type Props = { onSaved: (id: string) => void; cariRefreshKey?: number }

export default function SozlesmeNewView({ onSaved, cariRefreshKey = 0 }: Props) {
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: '',
    contractType: 'HIZMET',
    cashCariId: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    status: 'DRAFT',
    currency: 'TRY',
    totalAmount: '',
    vatIncluded: true,
    vatRate: '18',
    tevkifatRate: '',
    invoiceWillBeIssued: true,
    billingPeriod: 'AYLIK',
    dueDays: '30',
    paymentMethod: '',
    lateFeeNote: '',
    depositAmount: '',
    depositReturnNote: '',
    notes: '',
  })

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => Array.isArray(d) && setCaris(d))
  }, [cariRefreshKey])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name || !form.cashCariId) { toast.warning('Ad ve cari zorunlu'); return }
    setSaving(true)
    fetch('/api/finans/contracts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name,
        contractType: form.contractType,
        cashCariId: form.cashCariId,
        startDate: form.startDate,
        endDate: form.endDate || undefined,
        status: form.status,
        currency: form.currency,
        totalAmount: form.totalAmount ? Number(form.totalAmount) : undefined,
        vatIncluded: form.vatIncluded,
        vatRate: form.vatRate ? Number(form.vatRate) : undefined,
        tevkifatRate: form.tevkifatRate ? Number(form.tevkifatRate) : undefined,
        invoiceWillBeIssued: form.invoiceWillBeIssued,
        billingPeriod: form.billingPeriod || undefined,
        dueDays: form.dueDays ? Number(form.dueDays) : 30,
        paymentMethod: form.paymentMethod || undefined,
        lateFeeNote: form.lateFeeNote || undefined,
        depositAmount: form.depositAmount ? Number(form.depositAmount) : undefined,
        depositReturnNote: form.depositReturnNote || undefined,
        notes: form.notes || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Sözleşme oluşturuldu.')
        onSaved(data.id)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  return (
    <Card>
      <Card.Header><strong>Yeni sözleşme</strong></Card.Header>
      <Card.Body>
        <Form onSubmit={handleSubmit}>
          <Row className="g-2">
            <Col md={8}>
              <Form.Group className="mb-2">
                <Form.Label>Sözleşme adı / konu *</Form.Label>
                <Form.Control value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Sözleşme tipi *</Form.Label>
                <Form.Select value={form.contractType} onChange={(e) => setForm((f) => ({ ...f, contractType: e.target.value }))}>
                  {CONTRACT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Cari (taraf) *</Form.Label>
                <Form.Select value={form.cashCariId} onChange={(e) => setForm((f) => ({ ...f, cashCariId: e.target.value }))} required>
                  <option value="">Seçin</option>
                  {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Başlangıç tarihi *</Form.Label>
                <Form.Control type="date" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Bitiş tarihi</Form.Label>
                <Form.Control type="date" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Durum</Form.Label>
                <Form.Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                  {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Para birimi</Form.Label>
                <Form.Select value={form.currency} onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}>
                  <option value="TRY">TRY</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Sözleşme bedeli</Form.Label>
                <Form.Control type="number" step={0.01} value={form.totalAmount} onChange={(e) => setForm((f) => ({ ...f, totalAmount: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>KDV dahil</Form.Label>
                <Form.Check type="switch" checked={form.vatIncluded} onChange={(e) => setForm((f) => ({ ...f, vatIncluded: e.target.checked }))} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>KDV oranı %</Form.Label>
                <Form.Control type="number" step={0.01} value={form.vatRate} onChange={(e) => setForm((f) => ({ ...f, vatRate: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Tevkifat %</Form.Label>
                <Form.Control type="number" step={0.01} value={form.tevkifatRate} onChange={(e) => setForm((f) => ({ ...f, tevkifatRate: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={12}>
              <hr className="my-2" />
              <h6 className="text-muted">Faturalama / Ödeme planı</h6>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Fatura kesilecek</Form.Label>
                <Form.Check type="switch" checked={form.invoiceWillBeIssued} onChange={(e) => setForm((f) => ({ ...f, invoiceWillBeIssued: e.target.checked }))} />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Faturalama periyodu</Form.Label>
                <Form.Select value={form.billingPeriod} onChange={(e) => setForm((f) => ({ ...f, billingPeriod: e.target.value }))}>
                  {BILLING_PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Vade günü</Form.Label>
                <Form.Control type="number" value={form.dueDays} onChange={(e) => setForm((f) => ({ ...f, dueDays: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Tahsilat yöntemi</Form.Label>
                <Form.Control value={form.paymentMethod} onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))} placeholder="Havale, POS..." />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Depozito / teminat</Form.Label>
                <Form.Control type="number" step={0.01} value={form.depositAmount} onChange={(e) => setForm((f) => ({ ...f, depositAmount: e.target.value }))} />
              </Form.Group>
            </Col>
            <Col md={8}>
              <Form.Group className="mb-2">
                <Form.Label>Depozito iade şartı</Form.Label>
                <Form.Control value={form.depositReturnNote} onChange={(e) => setForm((f) => ({ ...f, depositReturnNote: e.target.value }))} placeholder="İade tarihi/şartı" />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group className="mb-2">
                <Form.Label>Gecikme faizi / ceza</Form.Label>
                <Form.Control value={form.lateFeeNote} onChange={(e) => setForm((f) => ({ ...f, lateFeeNote: e.target.value }))} placeholder="Opsiyonel" />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group className="mb-2">
                <Form.Label>Notlar</Form.Label>
                <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
              </Form.Group>
            </Col>
          </Row>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
        </Form>
      </Card.Body>
    </Card>
  )
}
