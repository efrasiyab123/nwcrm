'use client'

import { useEffect, useState } from 'react'
import { Card, Row, Col, Table, Button } from 'react-bootstrap'

type Summary = {
  totalAlacak: number
  totalBorç: number
  vadesiGecmisAlacak: number
  enBorclu5: { id: string; name: string; type: string; balance: number }[]
  enRiskli5: { id: string; name: string; openTotal: number; riskLimit: number | null }[]
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { onNavigateToListe?: () => void }

export default function CariDashboardView({ onNavigateToListe }: Props) {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/cari-hesaplar/summary')
      .then((r) => r.json())
      .then((data) => {
        if (!data.error) setSummary(data)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <p className="text-muted">Yükleniyor...</p>
  if (!summary) return <p className="text-muted">Özet alınamadı.</p>

  return (
    <>
      <Row className="g-3 mb-4">
        <Col md={4}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <h6 className="text-muted mb-1">Toplam Alacak</h6>
              <h4 className="text-success mb-0">{formatMoney(summary.totalAlacak)}</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <h6 className="text-muted mb-1">Toplam Borç</h6>
              <h4 className="text-danger mb-0">{formatMoney(summary.totalBorç)}</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="border-0 shadow-sm">
            <Card.Body>
              <h6 className="text-muted mb-1">Vadesi Geçmiş Alacak</h6>
              <h4 className="text-warning mb-0">{formatMoney(summary.vadesiGecmisAlacak)}</h4>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col md={6}>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-transparent d-flex justify-content-between align-items-center">
              <strong>En Borçlu 5 Cari (Alacak)</strong>
              {onNavigateToListe && (
                <Button size="sm" variant="outline-primary" onClick={onNavigateToListe}>Cari listesi</Button>
              )}
            </Card.Header>
            <Card.Body className="p-0">
              {summary.enBorclu5.length === 0 ? (
                <p className="text-muted p-3 mb-0">Kayıt yok.</p>
              ) : (
                <Table size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Cari</th>
                      <th className="text-end">Bakiye</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.enBorclu5.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td className="text-end text-success">{formatMoney(c.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col md={6}>
          <Card className="border-0 shadow-sm">
            <Card.Header className="bg-transparent">
              <strong>En Riskli 5 Cari (Limit aşımı)</strong>
            </Card.Header>
            <Card.Body className="p-0">
              {summary.enRiskli5.length === 0 ? (
                <p className="text-muted p-3 mb-0">Risk limiti aşan cari yok.</p>
              ) : (
                <Table size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Cari</th>
                      <th className="text-end">Açık Tutar</th>
                      <th className="text-end">Limit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.enRiskli5.map((c) => (
                      <tr key={c.id}>
                        <td>{c.name}</td>
                        <td className="text-end">{formatMoney(c.openTotal)}</td>
                        <td className="text-end text-danger">{c.riskLimit != null ? formatMoney(c.riskLimit) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </>
  )
}
