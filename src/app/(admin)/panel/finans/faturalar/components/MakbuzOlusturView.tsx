'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, Table, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Cari = { id: string; name: string }
type Account = { id: string; name: string; type: string }
type OpenInvoice = {
  id: string
  series: string | null
  number: string | null
  dueDate: string
  totalAmount: number
  paidAmount: number
  remaining: number
}

const ODEME_YONTEMI = [
  { value: 'NAKIT', label: 'Nakit' },
  { value: 'HAVALE_EFT', label: 'Havale/EFT' },
  { value: 'FAST', label: 'FAST' },
  { value: 'POS', label: 'POS' },
  { value: 'CEK', label: 'Çek' },
  { value: 'SENET', label: 'Senet' },
]

type Props = { onSaved?: () => void }

export default function MakbuzOlusturView({ onSaved }: Props) {
  const [caris, setCaris] = useState<Cari[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [type, setType] = useState('TAHSILAT')
  const [cashCariId, setCashCariId] = useState('')
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().slice(0, 10))
  const [accountId, setAccountId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('HAVALE_EFT')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [openInvoices, setOpenInvoices] = useState<OpenInvoice[]>([])
  const [allocations, setAllocations] = useState<Record<string, number>>({})
  const [submitting, setSubmitting] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    Promise.all([
      fetch('/api/finans/caris').then((r) => r.json()),
      fetch('/api/finans/accounts?activeOnly=true').then((r) => r.json()),
    ])
      .then(([cData, aData]) => {
        setCaris(Array.isArray(cData) ? cData : [])
        setAccounts(Array.isArray(aData) ? aData : [])
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!cashCariId) {
      setOpenInvoices([])
      setAllocations({})
      return
    }
    const invType = type === 'TAHSILAT' ? 'SATIS' : 'ALIS'
    fetch(`/api/finans/invoices/open-by-cari?cashCariId=${cashCariId}&type=${invType}`)
      .then((r) => r.json())
      .then((data) => {
        setOpenInvoices(Array.isArray(data) ? data : [])
        setAllocations({})
      })
      .catch(() => setOpenInvoices([]))
  }, [cashCariId, type])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  const setAlloc = (invoiceId: string, value: number) => {
    setAllocations((prev) => ({ ...prev, [invoiceId]: value }))
  }

  const tamKapat = (inv: OpenInvoice) => setAlloc(inv.id, inv.remaining)
  const kismiKapat = (inv: OpenInvoice, tutar: number) => setAlloc(inv.id, Math.min(tutar, inv.remaining))
  const otomatikDagit = () => {
    const amt = Number(amount) || 0
    if (amt <= 0) return
    let kalan = amt
    const next: Record<string, number> = {}
    for (const inv of openInvoices) {
      if (kalan <= 0) break
      const pay = Math.min(inv.remaining, kalan)
      next[inv.id] = pay
      kalan -= pay
    }
    setAllocations(next)
  }

  const totalAlloc = Object.values(allocations).reduce((s, a) => s + a, 0)
  const receiptAmount = Number(amount) || 0
  const allocOk = Math.abs(totalAlloc - receiptAmount) < 0.02

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!cashCariId || !accountId || !amount || Number(amount) <= 0) {
      toast.warning('Cari, hesap ve tutar zorunlu.')
      return
    }
    if (Object.keys(allocations).length > 0 && !allocOk) {
      toast.warning('Dağıtım toplamı makbuz tutarına eşit olmalı.')
      return
    }
    setSubmitting(true)
    fetch('/api/finans/receipts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type,
        cashCariId,
        receiptDate,
        accountId,
        paymentMethod,
        amount: Number(amount),
        description: description || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          toast.error(data.error)
          return
        }
        const receiptId = data.id
        const allocList = Object.entries(allocations).filter(([, v]) => v > 0).map(([invoiceId, amount]: [string, number]) => ({ invoiceId, amount }))
        if (allocList.length > 0) {
          return fetch('/api/finans/invoice-payments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ receiptId, allocations: allocList }),
          }).then((r2) => r2.json()).then((d2) => {
            if (d2.error) toast.error(d2.error)
            else toast.success('Makbuz ve fatura eşleştirmesi kaydedildi.')
            onSaved?.()
          })
        }
        toast.success('Makbuz oluşturuldu.')
        setAmount('')
        setDescription('')
        setAllocations({})
        onSaved?.()
      })
      .catch(() => toast.error('Makbuz oluşturulamadı.'))
      .finally(() => setSubmitting(false))
  }

  return (
    <>
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Makbuz Oluştur</h5>
        <p className="text-muted small mb-3">
          Tahsilat (cari alacak) veya Ödeme (cari borç). Kaydedilince kasa fişi oluşturulur. Aşağıdan faturalara dağıtım yapabilirsiniz.
        </p>
        <Form onSubmit={handleSubmit}>
          <Row>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Tür *</Form.Label>
                <Form.Select value={type} onChange={(e) => setType(e.target.value)}>
                  <option value="TAHSILAT">Tahsilat</option>
                  <option value="ODEME">Ödeme</option>
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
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
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Tarih *</Form.Label>
                <Form.Control type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Hesap (Kasa/Banka) *</Form.Label>
                <Form.Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                  <option value="">Seçin</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Ödeme yöntemi *</Form.Label>
                <Form.Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  {ODEME_YONTEMI.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Tutar (Net) *</Form.Label>
                <Form.Control type="number" min={0} step={0.01} value={amount} onChange={(e) => setAmount(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Açıklama</Form.Label>
                <Form.Control value={description} onChange={(e) => setDescription(e.target.value)} />
              </Form.Group>
            </Col>
          </Row>

          {cashCariId && openInvoices.length > 0 && (
            <Card className="mt-3 border-primary">
              <Card.Header className="py-2">
                <strong>Faturalardan seç (dağıtım)</strong>
                <Button size="sm" variant="outline-primary" className="ms-2" onClick={otomatikDagit}>Otomatik dağıt (FIFO)</Button>
              </Card.Header>
              <Card.Body className="py-2">
                <Table size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Seri/No</th>
                      <th>Vade</th>
                      <th>Kalan</th>
                      <th>Dağıtılacak</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {openInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td>{inv.series}/{inv.number}</td>
                        <td>{new Date(inv.dueDate).toLocaleDateString('tr-TR')}</td>
                        <td>{formatMoney(inv.remaining)}</td>
                        <td>
                          <Form.Control
                            size="sm"
                            type="number"
                            min={0}
                            max={inv.remaining}
                            step={0.01}
                            value={allocations[inv.id] ?? ''}
                            onChange={(e) => kismiKapat(inv, Number(e.target.value) || 0)}
                            placeholder="0"
                            style={{ width: 120 }}
                          />
                        </td>
                        <td>
                          <Button size="sm" variant="outline-success" onClick={() => tamKapat(inv)}>Tam kapat</Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                <p className="small mb-0 mt-2">
                  Dağıtım toplamı: <strong>{formatMoney(totalAlloc)}</strong>
                  {receiptAmount > 0 && (allocOk ? <span className="text-success"> ✓ Makbuz tutarına eşit</span> : <span className="text-danger"> (Makbuz: {formatMoney(receiptAmount)})</span>)}
                </p>
              </Card.Body>
            </Card>
          )}

          <Button type="submit" variant="primary" className="mt-3" disabled={submitting}>
            {submitting ? 'Kaydediliyor...' : 'Makbuz kaydet'}
          </Button>
        </Form>
      </Card.Body>
    </Card>

    <AddCariModal
      show={showAddCari}
      onHide={() => setShowAddCari(false)}
      onSuccess={() => {
        fetch('/api/finans/caris')
          .then((r) => r.json())
          .then((data) => {
            if (Array.isArray(data)) setCaris(data)
          })
        setShowAddCari(false)
        toast.success('Cari eklendi.')
      }}
    />
  </>
  )
}
