'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Props = { onSaved?: () => void }

const HAREKET_TIP = [
  { value: 'ADJUSTMENT_DEBIT', label: 'Borç düzeltme' },
  { value: 'ADJUSTMENT_CREDIT', label: 'Alacak düzeltme' },
  { value: 'KUR_FARKI', label: 'Kur farkı' },
  { value: 'VIRMAN', label: 'Virman' },
]

export default function CariHareketView({ onSaved }: Props) {
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [cashCariId, setCashCariId] = useState('')
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().slice(0, 10))
  const [docType, setDocType] = useState('ADJUSTMENT_DEBIT')
  const [docNo, setDocNo] = useState('')
  const [description, setDescription] = useState('')
  const [debit, setDebit] = useState('')
  const [credit, setCredit] = useState('')
  const [saving, setSaving] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cashCariId) { toast.warning('Cari seçin'); return }
    const d = Number(debit) || 0
    const c = Number(credit) || 0
    if (d === 0 && c === 0) { toast.warning('Borç veya alacak tutarı girin'); return }
    setSaving(true)
    fetch('/api/finans/cari-ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cashCariId,
        transactionDate,
        docType,
        docNo: docNo || undefined,
        description: description || undefined,
        debit: d,
        credit: c,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Hareket eklendi.')
        setDebit('')
        setCredit('')
        setDescription('')
        onSaved?.()
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setSaving(false))
  }

  return (
    <>
    <Card>
      <Card.Body>
        <h6 className="mb-3">Cari hareket girişi (düzeltme, kur farkı, virman)</h6>
        <Form onSubmit={handleSubmit}>
          <Row className="g-2">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Cari *</Form.Label>
                <InputGroup>
                  <Form.Select value={cashCariId} onChange={(e) => setCashCariId(e.target.value)} required>
                    <option value="">Seçin</option>
                    {caris.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                  <Button variant="outline-secondary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">+ Cari</Button>
                </InputGroup>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Tarih *</Form.Label>
                <Form.Control type="date" value={transactionDate} onChange={(e) => setTransactionDate(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="small">Hareket türü</Form.Label>
                <Form.Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                  {HAREKET_TIP.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="small">Belge no</Form.Label>
                <Form.Control value={docNo} onChange={(e) => setDocNo(e.target.value)} placeholder="Opsiyonel" />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group>
                <Form.Label className="small">Açıklama</Form.Label>
                <Form.Control value={description} onChange={(e) => setDescription(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Borç</Form.Label>
                <Form.Control type="number" min={0} step={0.01} value={debit} onChange={(e) => setDebit(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Alacak</Form.Label>
                <Form.Control type="number" min={0} step={0.01} value={credit} onChange={(e) => setCredit(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
            </Col>
          </Row>
        </Form>
      </Card.Body>
    </Card>

    <AddCariModal
      show={showAddCari}
      onHide={() => setShowAddCari(false)}
      onSuccess={() => {
        fetch('/api/finans/caris').then((r) => r.json()).then((d) => Array.isArray(d) && setCaris(d))
        setShowAddCari(false)
        toast.success('Cari eklendi.')
      }}
    />
  </>
  )
}
