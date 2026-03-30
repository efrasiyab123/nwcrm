'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, Table, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Cari = { id: string; name: string; vknTckn?: string | null; vergiDairesi?: string | null }

type Line = {
  productName: string
  quantity: number
  unit: string
  unitPrice: number
  discountPercent: number
  vatRate: number
  tevkifatRate: number | ''
  lineMatrah?: number
  lineVat?: number
  lineTotal?: number
}

const KDV_ORANLARI = [1, 10, 18, 20]
const TEVKIFAT_ORANLARI = [2, 3, 5, 7, 9]

type Props = { onSaved?: () => void }

export default function FaturaOlusturView({ onSaved }: Props) {
  const [caris, setCaris] = useState<Cari[]>([])
  const [type, setType] = useState('SATIS')
  const [documentType, setDocumentType] = useState('EARSIV')
  const [cashCariId, setCashCariId] = useState('')
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10))
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10))
  const [series, setSeries] = useState('')
  const [number, setNumber] = useState('')
  const [currency, setCurrency] = useState('TRY')
  const [vatIncluded, setVatIncluded] = useState(false)
  const [description, setDescription] = useState('')
  const [lines, setLines] = useState<Line[]>([
    { productName: '', quantity: 1, unit: 'ADET', unitPrice: 0, discountPercent: 0, vatRate: 18, tevkifatRate: '' },
  ])
  const [submitting, setSubmitting] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    fetch('/api/finans/caris')
      .then((r) => r.json())
      .then((data) => setCaris(Array.isArray(data) ? data : []))
      .catch(() => setCaris([]))
  }, [])

  const selectedCari = caris.find((c) => c.id === cashCariId)

  const addLine = () => {
    setLines((prev) => [...prev, { productName: '', quantity: 1, unit: 'ADET', unitPrice: 0, discountPercent: 0, vatRate: 18, tevkifatRate: '' }])
  }

  const updateLine = (index: number, field: keyof Line, value: string | number) => {
    setLines((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const removeLine = (index: number) => {
    if (lines.length <= 1) return
    setLines((prev) => prev.filter((_, i) => i !== index))
  }

  const calcLine = (l: Line) => {
    const qty = Number(l.quantity) || 0
    const price = Number(l.unitPrice) || 0
    const brut = qty * price
    const discount = brut * (Number(l.discountPercent) || 0) / 100
    const matrah = brut - discount
    const vatRate = Number(l.vatRate) || 18
    const vat = matrah * (vatRate / 100)
    const tevkifat = l.tevkifatRate !== '' && l.tevkifatRate != null ? vat * (Number(l.tevkifatRate) / 10) : 0
    return { matrah, lineVat: vat - tevkifat, lineTotal: matrah + vat - tevkifat }
  }

  const totals = lines.reduce(
    (acc, l) => {
      const c = calcLine(l)
      return {
        matrah: acc.matrah + c.matrah,
        vat: acc.vat + c.lineVat,
        total: acc.total + c.lineTotal,
      }
    },
    { matrah: 0, vat: 0, total: 0 }
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cashCariId) {
      toast.warning('Cari seçin.')
      return
    }
    const validLines = lines.filter((l) => l.productName.trim() && Number(l.unitPrice) >= 0)
    if (validLines.length === 0) {
      toast.warning('En az bir kalem girin.')
      return
    }
    setSubmitting(true)
    fetch('/api/finans/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        documentType,
        series: series || undefined,
        number: number || undefined,
        invoiceDate,
        dueDate,
        cashCariId,
        currency,
        vatIncluded,
        vknTckn: selectedCari?.vknTckn,
        vergiDairesi: selectedCari?.vergiDairesi,
        description: description || undefined,
        lines: validLines.map((l) => ({
          productName: l.productName,
          quantity: l.quantity,
          unit: l.unit,
          unitPrice: l.unitPrice,
          discountPercent: l.discountPercent || 0,
          vatRate: l.vatRate,
          tevkifatRate: l.tevkifatRate === '' ? undefined : Number(l.tevkifatRate),
        })),
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          toast.error(data.error)
          return
        }
        if (data.riskLimitExceeded) toast.warning('Risk limiti aşıldı. Fatura yine de oluşturuldu.')
        else toast.success('Fatura oluşturuldu.')
        setLines([{ productName: '', quantity: 1, unit: 'ADET', unitPrice: 0, discountPercent: 0, vatRate: 18, tevkifatRate: '' }])
        setSeries('')
        setNumber('')
        onSaved?.()
      })
      .catch(() => toast.error('Fatura oluşturulamadı.'))
      .finally(() => setSubmitting(false))
  }

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  return (
    <>
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Fatura Oluştur</h5>
        <Form onSubmit={handleSubmit}>
          <Row>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Fatura tipi</Form.Label>
                <Form.Select value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="SATIS">Satış</option>
                  <option value="ALIS">Alış</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Belge türü</Form.Label>
                <Form.Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                  <option value="EFATURA">e-Fatura</option>
                  <option value="EARSIV">e-Arşiv</option>
                  <option value="KAGIT_FATURA">Kağıt</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Seri</Form.Label>
                <Form.Control value={series} onChange={(e) => setSeries(e.target.value)} placeholder="A" />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>No</Form.Label>
                <Form.Control value={number} onChange={(e) => setNumber(e.target.value)} placeholder="Otomatik" />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Para birimi</Form.Label>
                <Form.Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="TRY">TRY</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Cari *</Form.Label>
                <InputGroup>
                  <Form.Select value={cashCariId} onChange={(e) => setCashCariId(e.target.value)} required>
                    <option value="">Seçin</option>
                    {caris.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                  <Button variant="outline-secondary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">
                    + Cari
                  </Button>
                </InputGroup>
                {selectedCari && (selectedCari.vknTckn || selectedCari.vergiDairesi) && (
                  <small className="text-muted">VKN/TCKN: {selectedCari.vknTckn || '-'} | Vergi dairesi: {selectedCari.vergiDairesi || '-'}</small>
                )}
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Fatura tarihi *</Form.Label>
                <Form.Control type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Vade tarihi *</Form.Label>
                <Form.Control type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Check type="checkbox" label="KDV dahil" checked={vatIncluded} onChange={(e) => setVatIncluded(e.target.checked)} />
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-2">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control as="textarea" rows={1} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Form.Group>

          <h6 className="mt-3 mb-2">Fatura kalemleri</h6>
          <div className="table-responsive">
            <Table size="sm" bordered>
              <thead>
                <tr>
                  <th>Ürün/Hizmet</th>
                  <th>Miktar</th>
                  <th>Birim</th>
                  <th>Birim fiyat</th>
                  <th>İnd.%</th>
                  <th>KDV %</th>
                  <th>Tevkifat</th>
                  <th>Satır toplam</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const c = calcLine(l)
                  return (
                    <tr key={i}>
                      <td><Form.Control size="sm" value={l.productName} onChange={(e) => updateLine(i, 'productName', e.target.value)} placeholder="Ad" /></td>
                      <td><Form.Control size="sm" type="number" min={0} step={0.01} value={l.quantity} onChange={(e) => updateLine(i, 'quantity', e.target.value)} /></td>
                      <td><Form.Control size="sm" value={l.unit} onChange={(e) => updateLine(i, 'unit', e.target.value)} /></td>
                      <td><Form.Control size="sm" type="number" min={0} step={0.01} value={l.unitPrice || ''} onChange={(e) => updateLine(i, 'unitPrice', e.target.value)} /></td>
                      <td><Form.Control size="sm" type="number" min={0} max={100} value={l.discountPercent || ''} onChange={(e) => updateLine(i, 'discountPercent', e.target.value)} /></td>
                      <td>
                        <Form.Select size="sm" value={l.vatRate} onChange={(e) => updateLine(i, 'vatRate', Number(e.target.value))}>
                          {KDV_ORANLARI.map((r) => (<option key={r} value={r}>%{r}</option>))}
                        </Form.Select>
                      </td>
                      <td>
                        <Form.Select size="sm" value={l.tevkifatRate === '' ? '' : l.tevkifatRate} onChange={(e) => updateLine(i, 'tevkifatRate', e.target.value === '' ? '' : Number(e.target.value))}>
                          <option value="">Yok</option>
                          {TEVKIFAT_ORANLARI.map((r) => (<option key={r} value={r}>{r}/10</option>))}
                        </Form.Select>
                      </td>
                      <td>{formatMoney(c.lineTotal)}</td>
                      <td><Button size="sm" variant="outline-danger" onClick={() => removeLine(i)}>×</Button></td>
                    </tr>
                  )
                })}
              </tbody>
            </Table>
          </div>
          <Button type="button" variant="outline-secondary" size="sm" className="mb-2" onClick={addLine}>+ Kalem ekle</Button>

          <Row className="mb-3">
            <Col md={4}>
              <p className="mb-0">Ara toplam (matrah): <strong>{formatMoney(totals.matrah)}</strong></p>
              <p className="mb-0">KDV toplam: <strong>{formatMoney(totals.vat)}</strong></p>
              <p className="mb-0">Genel toplam: <strong>{formatMoney(totals.total)}</strong></p>
            </Col>
          </Row>
          <Button type="submit" variant="primary" disabled={submitting}>{submitting ? 'Kaydediliyor...' : 'Fatura kaydet (taslak)'}</Button>
        </Form>
      </Card.Body>
    </Card>

    <AddCariModal
      show={showAddCari}
      onHide={() => setShowAddCari(false)}
      onSuccess={() => {
        fetch('/api/finans/caris')
          .then((r) => r.json())
          .then((data) => { if (Array.isArray(data)) setCaris(data) })
        setShowAddCari(false)
        toast.success('Cari eklendi.')
      }}
    />
  </>
  )
}
