'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Props = {
  properties: { id: string; title: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
}

export default function ValuationForm({ properties, editId, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [form, setForm] = useState({
    propertyId: '',
    bankName: '',
    valuationCompany: '',
    reportNo: '',
    reportDate: '',
    expiryDate: '',
    valuationAmount: '',
    currency: 'TRY',
    exchangeRate: '',
    valuationAmountTry: '',
    vatIncluded: true,
    suggestedLoanAmount: '',
    ltvRatio: '',
    grossArea: '',
    netArea: '',
    valuationMethod: '',
    riskNote: '',
    riskScore: '',
    description: '',
    status: 'TASLAK',
  })

  const update = (key: string, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        bankName: '',
        valuationCompany: '',
        reportNo: '',
        reportDate: new Date().toISOString().slice(0, 10),
        expiryDate: '',
        valuationAmount: '',
        currency: 'TRY',
        exchangeRate: '',
        valuationAmountTry: '',
        vatIncluded: true,
        suggestedLoanAmount: '',
        ltvRatio: '',
        grossArea: '',
        netArea: '',
        valuationMethod: '',
        riskNote: '',
        riskScore: '',
        description: '',
        status: 'TASLAK',
      })
      setPdfFile(null)
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/ekspertiz/valuations/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          bankName: d.bankName ?? '',
          valuationCompany: d.valuationCompany ?? '',
          reportNo: d.reportNo ?? '',
          reportDate: d.reportDate ? new Date(d.reportDate).toISOString().slice(0, 10) : '',
          expiryDate: d.expiryDate ? new Date(d.expiryDate).toISOString().slice(0, 10) : '',
          valuationAmount: d.valuationAmount != null ? String(d.valuationAmount) : '',
          currency: d.currency ?? 'TRY',
          exchangeRate: d.exchangeRate != null ? String(d.exchangeRate) : '',
          valuationAmountTry: d.valuationAmountTry != null ? String(d.valuationAmountTry) : '',
          vatIncluded: !!d.vatIncluded,
          suggestedLoanAmount: d.suggestedLoanAmount != null ? String(d.suggestedLoanAmount) : '',
          ltvRatio: d.ltvRatio != null ? String(d.ltvRatio) : '',
          grossArea: d.grossArea != null ? String(d.grossArea) : '',
          netArea: d.netArea != null ? String(d.netArea) : '',
          valuationMethod: d.valuationMethod ?? '',
          riskNote: d.riskNote ?? '',
          riskScore: d.riskScore != null ? String(d.riskScore) : '',
          description: d.description ?? '',
          status: d.status ?? 'TASLAK',
        })
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [editId])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId || !form.bankName || !form.reportDate || !form.valuationAmount) {
      toast.warning('Taşınmaz, banka adı, rapor tarihi ve ekspertiz değeri zorunludur.')
      return
    }
    setSaving(true)
    const payload = {
      propertyId: form.propertyId,
      bankName: form.bankName,
      valuationCompany: form.valuationCompany || undefined,
      reportNo: form.reportNo || undefined,
      reportDate: form.reportDate,
      expiryDate: form.expiryDate || undefined,
      valuationAmount: Number(form.valuationAmount),
      currency: form.currency,
      exchangeRate: form.exchangeRate ? Number(form.exchangeRate) : undefined,
      valuationAmountTry: form.valuationAmountTry ? Number(form.valuationAmountTry) : undefined,
      vatIncluded: form.vatIncluded,
      suggestedLoanAmount: form.suggestedLoanAmount ? Number(form.suggestedLoanAmount) : undefined,
      ltvRatio: form.ltvRatio ? Number(form.ltvRatio) : undefined,
      grossArea: form.grossArea ? Number(form.grossArea) : undefined,
      netArea: form.netArea ? Number(form.netArea) : undefined,
      valuationMethod: form.valuationMethod || undefined,
      riskNote: form.riskNote || undefined,
      riskScore: form.riskScore ? Number(form.riskScore) : undefined,
      description: form.description || undefined,
      status: form.status,
    }
    const url = editId ? `/api/ekspertiz/valuations/${editId}` : '/api/ekspertiz/valuations'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then(async (d) => {
        if (d.error) throw new Error(d.error)
        const valuationId = d.id ?? editId
        if (pdfFile && valuationId) {
          if (pdfFile.type !== 'application/pdf') {
            toast.warning('Sadece PDF yüklenebilir.')
            onSuccess()
            return
          }
          if (pdfFile.size > 20 * 1024 * 1024) {
            toast.warning('PDF en fazla 20MB olabilir.')
            onSuccess()
            return
          }
          const fd = new FormData()
          fd.append('file', pdfFile)
          fd.append('pdf', pdfFile)
          const up = await fetch(`/api/ekspertiz/valuations/${valuationId}/documents`, { method: 'POST', body: fd })
          const upJson = await up.json()
          if (upJson.error) throw new Error(upJson.error)
          toast.success(editId ? 'Güncellendi, PDF yüklendi.' : 'Kayıt oluşturuldu, PDF yüklendi.')
        } else {
          toast.success(editId ? 'Güncellendi.' : 'Kayıt oluşturuldu.')
        }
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
            <Form.Label>Banka adı</Form.Label>
            <Form.Control type="text" value={form.bankName} onChange={(e) => update('bankName', e.target.value)} required />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Ekspertiz firması</Form.Label>
            <Form.Control type="text" value={form.valuationCompany} onChange={(e) => update('valuationCompany', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Rapor no</Form.Label>
            <Form.Control type="text" value={form.reportNo} onChange={(e) => update('reportNo', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Rapor tarihi</Form.Label>
            <Form.Control type="date" value={form.reportDate} onChange={(e) => update('reportDate', e.target.value)} required />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Geçerlilik bitiş</Form.Label>
            <Form.Control type="date" value={form.expiryDate} onChange={(e) => update('expiryDate', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Ekspertiz değeri</Form.Label>
            <Form.Control type="number" step="0.01" value={form.valuationAmount} onChange={(e) => update('valuationAmount', e.target.value)} required />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Para birimi</Form.Label>
            <Form.Select value={form.currency} onChange={(e) => update('currency', e.target.value)}>
              <option value="TRY">TRY</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Kur</Form.Label>
            <Form.Control type="number" step="0.000001" value={form.exchangeRate} onChange={(e) => update('exchangeRate', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Değer (TRY)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.valuationAmountTry} onChange={(e) => update('valuationAmountTry', e.target.value)} placeholder="Opsiyonel" />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>KDV</Form.Label>
            <Form.Check type="checkbox" label="Dahil" checked={form.vatIncluded} onChange={(e) => update('vatIncluded', e.target.checked)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Önerilen kredi limiti</Form.Label>
            <Form.Control type="number" step="0.01" value={form.suggestedLoanAmount} onChange={(e) => update('suggestedLoanAmount', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>LTV oranı (%)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.ltvRatio} onChange={(e) => update('ltvRatio', e.target.value)} placeholder="Kredi/Değer" />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Durum</Form.Label>
            <Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>
              {['TASLAK', 'ONAYLANDI', 'GECERLI', 'SURESI_DOLDU'].map((s) => (
                <option key={s} value={s}>{s === 'TASLAK' ? 'Taslak' : s === 'ONAYLANDI' ? 'Onaylandı' : s === 'GECERLI' ? 'Geçerli' : 'Süresi doldu'}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Brüt alan (m²)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.grossArea} onChange={(e) => update('grossArea', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Net alan (m²)</Form.Label>
            <Form.Control type="number" step="0.01" value={form.netArea} onChange={(e) => update('netArea', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Değerleme yöntemi</Form.Label>
            <Form.Select value={form.valuationMethod} onChange={(e) => update('valuationMethod', e.target.value)}>
              <option value="">Seçiniz</option>
              <option value="emsal">Emsal</option>
              <option value="gelir_indirgeme">Gelir indirgeme</option>
              <option value="maliyet">Maliyet</option>
              <option value="diger">Diğer</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Risk puanı (1-10)</Form.Label>
            <Form.Control type="number" min={1} max={10} value={form.riskScore} onChange={(e) => update('riskScore', e.target.value)} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-2">
            <Form.Label>Risk notu</Form.Label>
            <Form.Control as="textarea" rows={1} value={form.riskNote} onChange={(e) => update('riskNote', e.target.value)} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-2">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.description} onChange={(e) => update('description', e.target.value)} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-2">
            <Form.Label>Rapor PDF (opsiyonel)</Form.Label>
            <Form.Control
              type="file"
              accept="application/pdf"
              onChange={(e) => setPdfFile((e.target as HTMLInputElement).files?.[0] ?? null)}
            />
            {pdfFile && (
              <Form.Text className="text-muted">
                Seçili: {pdfFile.name} ({(pdfFile.size / 1024).toFixed(1)} KB). Kaydet’e basınca yüklenecek.
              </Form.Text>
            )}
            <Form.Text className="text-muted">Maks 20MB. Yeni kayıtta veya düzenlemede ekleyebilirsiniz; detayda da yeni versiyon yükleyebilirsiniz.</Form.Text>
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
