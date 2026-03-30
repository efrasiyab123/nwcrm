'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Table, Button, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Aging = {
  asOf: string
  totals: { b0_30: number; b31_60: number; b61_90: number; b90: number }
  byCari: Array<{
    cashCariId: string
    name: string
    type: string
    b0_30: number
    b31_60: number
    b61_90: number
    b90: number
  }>
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

export default function YashlandirmaView() {
  const [data, setData] = useState<Aging | null>(null)
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [filterCari, setFilterCari] = useState('')
  const [asOf, setAsOf] = useState(new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(true)
  const [showAddCari, setShowAddCari] = useState(false)

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const url = filterCari
      ? `/api/finans/cari-hesaplar/aging?asOf=${asOf}&cashCariId=${encodeURIComponent(filterCari)}`
      : `/api/finans/cari-hesaplar/aging?asOf=${asOf}`
    fetch(url)
      .then((r) => r.json())
      .then((res) => { if (!res.error) setData(res) })
      .finally(() => setLoading(false))
  }, [asOf, filterCari])

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
            <Col md={2}>
              <Form.Group>
                <Form.Label className="small">Rapor tarihi</Form.Label>
                <Form.Control type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Cari (opsiyonel)</Form.Label>
                <InputGroup>
                  <Form.Select value={filterCari} onChange={(e) => setFilterCari(e.target.value)}>
                    <option value="">Tüm cariler</option>
                    {caris.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                  <Button variant="outline-secondary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">+ Cari</Button>
                </InputGroup>
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {data && (
        <>
          <Row className="g-3 mb-4">
            <Col md={3}>
              <Card className="border-0 shadow-sm">
                <Card.Body className="py-2">
                  <h6 className="text-muted small mb-0">0–30 gün</h6>
                  <strong>{formatMoney(data.totals.b0_30)}</strong>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="border-0 shadow-sm">
                <Card.Body className="py-2">
                  <h6 className="text-muted small mb-0">31–60 gün</h6>
                  <strong>{formatMoney(data.totals.b31_60)}</strong>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="border-0 shadow-sm">
                <Card.Body className="py-2">
                  <h6 className="text-muted small mb-0">61–90 gün</h6>
                  <strong>{formatMoney(data.totals.b61_90)}</strong>
                </Card.Body>
              </Card>
            </Col>
            <Col md={3}>
              <Card className="border-0 shadow-sm">
                <Card.Body className="py-2">
                  <h6 className="text-muted small mb-0">90+ gün</h6>
                  <strong className="text-danger">{formatMoney(data.totals.b90)}</strong>
                </Card.Body>
              </Card>
            </Col>
          </Row>

          <Card>
            <Card.Header><strong>Cari bazında yaşlandırma</strong></Card.Header>
            <Card.Body className="p-0">
              {loading ? (
                <p className="text-muted p-3 mb-0">Yükleniyor...</p>
              ) : (
                <Table responsive size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Cari</th>
                      <th>Tür</th>
                      <th className="text-end">0–30</th>
                      <th className="text-end">31–60</th>
                      <th className="text-end">61–90</th>
                      <th className="text-end">90+</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.byCari.map((c) => (
                      <tr key={c.cashCariId}>
                        <td>{c.name}</td>
                        <td>{c.type}</td>
                        <td className="text-end">{c.b0_30 > 0 ? formatMoney(c.b0_30) : '-'}</td>
                        <td className="text-end">{c.b31_60 > 0 ? formatMoney(c.b31_60) : '-'}</td>
                        <td className="text-end">{c.b61_90 > 0 ? formatMoney(c.b61_90) : '-'}</td>
                        <td className="text-end">{c.b90 > 0 ? formatMoney(c.b90) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </>
      )}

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
