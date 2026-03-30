'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Props = {
  properties: { id: string; title: string }[]
  caris: { id: string; name: string }[]
  accounts: { id: string; name: string; type: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
}

export default function PropertySaleForm({ properties, caris, accounts, editId, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [form, setForm] = useState({
    propertyId: '',
    cashCariId: '',
    portfoyRef: '',
    status: 'DRAFT',
    satisBedeli: '',
    currency: 'TRY',
    tapuTarihi: '',
    kdvOrani: '18',
    kdvDahil: true,
    tevkifatOrani: '',
    komisyonOrani: '',
    komisyonTutar: '',
    pesinTaksit: 'PESIN',
    defaultAccountId: '',
    notes: '',
  })
  const [installments, setInstallments] = useState<{ vadeTarihi: string; tutar: string }[]>([
    { vadeTarihi: '', tutar: '' },
  ])

  const update = (key: string, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        cashCariId: '',
        portfoyRef: '',
        status: 'DRAFT',
        satisBedeli: '',
        currency: 'TRY',
        tapuTarihi: '',
        kdvOrani: '18',
        kdvDahil: true,
        tevkifatOrani: '',
        komisyonOrani: '',
        komisyonTutar: '',
        pesinTaksit: 'PESIN',
        defaultAccountId: '',
        notes: '',
      })
      setInstallments([{ vadeTarihi: '', tutar: '' }])
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/finans/property-sales/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          cashCariId: d.cashCariId ?? '',
          portfoyRef: d.portfoyRef ?? '',
          status: d.status ?? 'DRAFT',
          satisBedeli: d.satisBedeli != null ? String(d.satisBedeli) : '',
          currency: d.currency ?? 'TRY',
          tapuTarihi: d.tapuTarihi ? new Date(d.tapuTarihi).toISOString().slice(0, 10) : '',
          kdvOrani: d.kdvOrani != null ? String(d.kdvOrani) : '18',
          kdvDahil: !!d.kdvDahil,
          tevkifatOrani: d.tevkifatOrani != null ? String(d.tevkifatOrani) : '',
          komisyonOrani: d.komisyonOrani != null ? String(d.komisyonOrani) : '',
          komisyonTutar: d.komisyonTutar != null ? String(d.komisyonTutar) : '',
          pesinTaksit: d.pesinTaksit === 'TAKSIT' ? 'TAKSIT' : 'PESIN',
          defaultAccountId: d.defaultAccountId ?? '',
          notes: d.notes ?? '',
        })
        if (Array.isArray(d.installments) && d.installments.length > 0) {
          setInstallments(
            d.installments.map((i: { vadeTarihi: string; tutar: number }) => ({
              vadeTarihi: new Date(i.vadeTarihi).toISOString().slice(0, 10),
              tutar: String(i.tutar),
            }))
          )
        }
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [editId])

  const addInstallment = () => setInstallments((prev) => [...prev, { vadeTarihi: '', tutar: '' }])
  const removeInstallment = (idx: number) => setInstallments((prev) => prev.filter((_, i) => i !== idx))
  const updateInstallment = (idx: number, key: 'vadeTarihi' | 'tutar', value: string) => {
    setInstallments((prev) => prev.map((p, i) => (i === idx ? { ...p, [key]: value } : p)))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId || !form.cashCariId || !form.satisBedeli) {
      toast.warning('Taşınmaz, alıcı (cari) ve satış bedeli zorunludur.')
      return
    }
    setSaving(true)
    const payload: Record<string, unknown> = {
      propertyId: form.propertyId,
      cashCariId: form.cashCariId,
      portfoyRef: form.portfoyRef || undefined,
      status: form.status,
      satisBedeli: Number(form.satisBedeli),
      currency: form.currency,
      tapuTarihi: form.tapuTarihi || undefined,
      kdvOrani: Number(form.kdvOrani) || 18,
      kdvDahil: form.kdvDahil,
      tevkifatOrani: form.tevkifatOrani ? Number(form.tevkifatOrani) : undefined,
      komisyonOrani: form.komisyonOrani ? Number(form.komisyonOrani) : undefined,
      komisyonTutar: form.komisyonTutar ? Number(form.komisyonTutar) : undefined,
      pesinTaksit: form.pesinTaksit,
      defaultAccountId: form.defaultAccountId || undefined,
      notes: form.notes || undefined,
    }
    if (form.pesinTaksit === 'TAKSIT') {
      payload.installments = installments
        .filter((i) => i.vadeTarihi && Number(i.tutar) > 0)
        .map((i) => ({ vadeTarihi: i.vadeTarihi, tutar: Number(i.tutar) }))
    }
    const url = editId ? `/api/finans/property-sales/${editId}` : '/api/finans/property-sales'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success(editId ? 'Güncellendi.' : 'Kayıt oluşturuldu.')
        onSuccess()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <Row className="g-2">
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Taşınmaz</Form.Label>
            <Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)} required>
              <option value="">Seçiniz</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Alıcı (Cari)</Form.Label>
            <Form.Select value={form.cashCariId} onChange={(e) => update('cashCariId', e.target.value)} required>
              <option value="">Seçiniz</option>
              {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Satış bedeli</Form.Label>
            <Form.Control type="number" step="0.01" value={form.satisBedeli} onChange={(e) => update('satisBedeli', e.target.value)} required />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Para birimi</Form.Label>
            <Form.Select value={form.currency} onChange={(e) => update('currency', e.target.value)}>
              <option value="TRY">TRY</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Portföy ref.</Form.Label>
            <Form.Control type="text" value={form.portfoyRef} onChange={(e) => update('portfoyRef', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        {editId && (
          <Col md={4}>
            <Form.Group className="mb-2">
              <Form.Label>Durum</Form.Label>
              <Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>
                <option value="DRAFT">Taslak</option>
                <option value="TAPU_BEKLENIYOR">Tapu bekleniyor</option>
              </Form.Select>
            </Form.Group>
          </Col>
        )}
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tapu tarihi</Form.Label>
            <Form.Control type="date" value={form.tapuTarihi} onChange={(e) => update('tapuTarihi', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>KDV oranı (%)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.kdvOrani} onChange={(e) => update('kdvOrani', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>KDV</Form.Label>
            <Form.Check type="checkbox" label="Dahil" checked={form.kdvDahil} onChange={(e) => update('kdvDahil', e.target.checked)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tevkifat oranı (%)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.tevkifatOrani} onChange={(e) => update('tevkifatOrani', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Komisyon oranı (%)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.komisyonOrani} onChange={(e) => update('komisyonOrani', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Komisyon tutar</Form.Label>
            <Form.Control type="number" step="0.01" value={form.komisyonTutar} onChange={(e) => update('komisyonTutar', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Ödeme</Form.Label>
            <Form.Select value={form.pesinTaksit} onChange={(e) => update('pesinTaksit', e.target.value)}>
              <option value="PESIN">Peşin</option>
              <option value="TAKSIT">Taksitli</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Varsayılan banka hesabı (tahsilat)</Form.Label>
            <Form.Select value={form.defaultAccountId} onChange={(e) => update('defaultAccountId', e.target.value)}>
              <option value="">Seçiniz</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        {form.pesinTaksit === 'TAKSIT' && (
          <Col xs={12}>
            <Form.Label>Taksit planı</Form.Label>
            {installments.map((inst, idx) => (
              <div key={idx} className="d-flex gap-2 mb-2 align-items-center">
                <Form.Control type="date" value={inst.vadeTarihi} onChange={(e) => updateInstallment(idx, 'vadeTarihi', e.target.value)} style={{ maxWidth: 160 }} />
                <Form.Control type="number" step="0.01" value={inst.tutar} onChange={(e) => updateInstallment(idx, 'tutar', e.target.value)} placeholder="Tutar" style={{ maxWidth: 140 }} />
                <Button type="button" size="sm" variant="outline-danger" onClick={() => removeInstallment(idx)}>Sil</Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline-secondary" onClick={addInstallment}>+ Taksit ekle</Button>
          </Col>
        )}
        <Col xs={12}>
          <Form.Group className="mb-2">
            <Form.Label>Not</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>
      <div className="d-flex justify-content-end gap-2 mt-3">
        <Button variant="secondary" onClick={onCancel}>İptal</Button>
        <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
