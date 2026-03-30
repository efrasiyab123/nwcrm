'use client'

import { useEffect, useState } from 'react'
import { Card, Row, Col, Form, Button } from 'react-bootstrap'

type Summary = {
  periodId: string
  periodLabel: string
  buDonemToplamHakedis: number
  buDonemToplamKesinti: number
  buDonemOdenecekNet: number
  odenen: number
  kalanBorc: number
  onayBekleyenKalem: number
  odemeBekleyenPersonel: number
}

type Period = { id: string; year: number; month: number }

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { periodId: string; setPeriodId: (id: string) => void; onNavigateToListe?: () => void }

export default function HakedisDashboardView({ periodId, setPeriodId, onNavigateToListe }: Props) {
  const [periods, setPeriods] = useState<Period[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/hakedis/periods')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setPeriods(data)
        if (Array.isArray(data) && data.length > 0 && !periodId) setPeriodId(data[0].id)
      })
  }, [periodId, setPeriodId])

  useEffect(() => {
    if (!periodId) { setSummary(null); setLoading(false); return }
    setLoading(true)
    fetch(`/api/finans/hakedis/summary?periodId=${encodeURIComponent(periodId)}`)
      .then((r) => r.json())
      .then((data) => { if (!data.error) setSummary(data) })
      .finally(() => setLoading(false))
  }, [periodId])

  if (loading && !summary) return <p className="text-muted">Yükleniyor...</p>

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <Row className="g-2 align-items-end">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Dönem</Form.Label>
                <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
                  <option value="">Seçin</option>
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>{p.year}-{String(p.month).padStart(2, '0')}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
            {onNavigateToListe && (
              <Col>
                <Button variant="outline-primary" size="sm" onClick={onNavigateToListe}>Hakediş listesine git</Button>
              </Col>
            )}
          </Row>
        </Card.Body>
      </Card>

      {summary && (
        <Row className="g-3 mb-4">
          <Col md={4}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <h6 className="text-muted mb-1">Bu dönem toplam hakediş</h6>
                <h5 className="mb-0">{formatMoney(summary.buDonemToplamHakedis)}</h5>
              </Card.Body>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <h6 className="text-muted mb-1">Bu dönem toplam kesinti</h6>
                <h5 className="mb-0 text-danger">{formatMoney(summary.buDonemToplamKesinti)}</h5>
              </Card.Body>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <h6 className="text-muted mb-1">Bu dönem ödenecek net</h6>
                <h5 className="mb-0 text-primary">{formatMoney(summary.buDonemOdenecekNet)}</h5>
              </Card.Body>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <h6 className="text-muted mb-1">Ödenen</h6>
                <h5 className="mb-0 text-success">{formatMoney(summary.odenen)}</h5>
              </Card.Body>
            </Card>
          </Col>
          <Col md={4}>
            <Card className="border-0 shadow-sm">
              <Card.Body>
                <h6 className="text-muted mb-1">Kalan borç</h6>
                <h5 className="mb-0">{formatMoney(summary.kalanBorc)}</h5>
              </Card.Body>
            </Card>
          </Col>
          <Col md={2}>
            <Card className="border-0 shadow-sm">
              <Card.Body className="py-2">
                <h6 className="text-muted small mb-0">Onay bekleyen</h6>
                <h4 className="mb-0">{summary.onayBekleyenKalem}</h4>
              </Card.Body>
            </Card>
          </Col>
          <Col md={2}>
            <Card className="border-0 shadow-sm">
              <Card.Body className="py-2">
                <h6 className="text-muted small mb-0">Ödeme bekleyen personel</h6>
                <h4 className="mb-0">{summary.odemeBekleyenPersonel}</h4>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
    </>
  )
}
