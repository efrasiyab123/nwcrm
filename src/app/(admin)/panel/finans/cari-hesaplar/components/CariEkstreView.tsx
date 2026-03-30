'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Table, Button, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type LedgerRow = { date: string; docType: string; docNo: string; description: string; debit: number; credit: number; balance: number }
type Cari = { id: string; name: string }

const DOC_TYPE_LABEL: Record<string, string> = {
  INVOICE_SALES: 'Satış Faturası',
  INVOICE_PURCHASE: 'Alış Faturası',
  RECEIPT: 'Tahsilat',
  PAYMENT: 'Ödeme',
  ADJUSTMENT_DEBIT: 'Borç Düzeltme',
  ADJUSTMENT_CREDIT: 'Alacak Düzeltme',
  KUR_FARKI: 'Kur Farkı',
  VIRMAN: 'Virman',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { initialCashCariId?: string }
export default function CariEkstreView({ initialCashCariId }: Props) {
  const [caris, setCaris] = useState<Cari[]>([])
  const [cashCariId, setCashCariId] = useState(initialCashCariId || '')
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10))
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10))
  const [rows, setRows] = useState<LedgerRow[]>([])
  const [loading, setLoading] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => { if (initialCashCariId) setCashCariId(initialCashCariId) }, [initialCashCariId])
  useEffect(() => {
    if (!cashCariId) { setRows([]); return }
    setLoading(true)
    fetch(`/api/finans/cari-hesaplar/ledger?cashCariId=${encodeURIComponent(cashCariId)}&from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((data) => (data.rows ? setRows(data.rows) : setRows([])))
      .finally(() => setLoading(false))
  }, [cashCariId, from, to])

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Cari</Form.Label>
                <InputGroup>
                  <Form.Select value={cashCariId} onChange={(e) => setCashCariId(e.target.value)}>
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
                <Form.Label className="small">Başlangıç</Form.Label>
                <Form.Control type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Bitiş</Form.Label>
                <Form.Control type="date" value={to} onChange={(e) => setTo(e.target.value)} />
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header><strong>Cari Ekstre (hareketler + bakiye)</strong></Card.Header>
        <Card.Body className="p-0">
          {!cashCariId ? (
            <p className="text-muted p-3 mb-0">Cari seçin.</p>
          ) : loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <Table responsive size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Belge Türü</th>
                  <th>Belge No</th>
                  <th>Açıklama</th>
                  <th className="text-end">Borç</th>
                  <th className="text-end">Alacak</th>
                  <th className="text-end">Bakiye</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.date}</td>
                    <td>{DOC_TYPE_LABEL[r.docType] || r.docType}</td>
                    <td>{r.docNo}</td>
                    <td>{r.description}</td>
                    <td className="text-end">{r.debit > 0 ? formatMoney(r.debit) : ''}</td>
                    <td className="text-end">{r.credit > 0 ? formatMoney(r.credit) : ''}</td>
                    <td className="text-end fw-bold">{formatMoney(r.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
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
