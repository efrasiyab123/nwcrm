'use client'

import { useEffect, useState } from 'react'
import { Card, Row, Col, Table, Badge, Nav, Tab } from 'react-bootstrap'
import Link from 'next/link'

type PayrollDetail = {
  id: string
  totalBrut: number
  totalDeductions: number
  payableNet: number
  paidAmount: number
  status: string
  period: { id: string; year: number; month: number; status: string }
  user: { id: string; firstName: string | null; lastName: string | null; email: string }
  deductions: { id: string; type: string; amount: number; description: string | null }[]
  commissionItems: {
    id: string
    amount: number
    ruleName: string | null
    closingRecord: { id: string; closingDate: string; saleAmount: number; commissionAmount: number } | null
  }[]
  primPayments?: { id: string; receiptNo: string | null; transactionDate: string; netAmount: number }[]
}

type Props = { payrollId: string; onBackToList?: () => void }

export default function BordroDetayView({ payrollId, onBackToList }: Props) {
  const [data, setData] = useState<PayrollDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!payrollId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    fetch(`/api/finans/bordro/${payrollId}`)
      .then((r) => {
        if (!r.ok) throw new Error('Bordro bulunamadı')
        return r.json()
      })
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [payrollId])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  if (loading) return <p className="text-muted">Yükleniyor...</p>
  if (error || !data) {
    return (
      <Card>
        <Card.Body>
          <p className="text-danger">{error ?? 'Bordro yüklenemedi.'}</p>
          {onBackToList ? (
            <button type="button" className="btn btn-link link-primary p-0" onClick={onBackToList}>Bordro listesine dön</button>
          ) : (
            <Link href="/panel/finans/bordro/liste">Bordro listesine dön</Link>
          )}
        </Card.Body>
      </Card>
    )
  }

  const ekOdemeToplam = (data.commissionItems ?? []).reduce((s, c) => s + c.amount, 0)
  const payments = data.primPayments ?? []

  return (
    <>
      <Row>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Brüt toplam</p>
              <h6 className="mb-0">{formatMoney(data.totalBrut)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Ek ödemeler</p>
              <h6 className="mb-0">{formatMoney(ekOdemeToplam)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Kesintiler</p>
              <h6 className="mb-0">{formatMoney(data.totalDeductions)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Net</p>
              <h6 className="mb-0 text-primary">{formatMoney(data.payableNet)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Ödenen / Kalan</p>
              <h6 className="mb-0">{formatMoney(data.paidAmount)}</h6>
              <small className="text-muted">Kalan: {formatMoney(data.payableNet - data.paidAmount)}</small>
            </Card.Body>
          </Card>
        </Col>
        <Col md={2} className="col-6">
          <Card>
            <Card.Body>
              <p className="text-muted mb-1">Ödeme fişi</p>
              {payments.length > 0 ? (
                payments.map((t) => (
                  <Link key={t.id} href={`/panel/finans/kasa?transactionId=${t.id}`} className="d-block small">
                    {t.receiptNo ?? t.id.slice(0, 8)} — {formatMoney(t.netAmount)}
                  </Link>
                ))
              ) : (
                <span className="text-muted small">Henüz ödeme yok</span>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Card className="mt-3">
        <Card.Body>
          <h6 className="mb-2">Personel & Dönem</h6>
          <p className="mb-0">
            {[data.user.firstName, data.user.lastName].filter(Boolean).join(' ') || data.user.email} —{' '}
            {data.period?.year}-{String(data.period?.month ?? 0).padStart(2, '0')} —{' '}
            <Badge bg="secondary">{data.status}</Badge>
          </p>
        </Card.Body>
      </Card>

      <Card className="mt-3">
        <Card.Body>
          <Tab.Container defaultActiveKey="kalemler">
            <Nav variant="tabs" className="nav-tabs-custom nav-primary mb-3">
              <Nav.Item>
                <Nav.Link eventKey="kalemler">Bordro kalemleri</Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="ekler">Ekler (pdf, dekont)</Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="onay">Onay geçmişi</Nav.Link>
              </Nav.Item>
            </Nav>
            <Tab.Content>
              <Tab.Pane eventKey="kalemler">
                {data.deductions && data.deductions.length > 0 && (
                  <>
                    <h6 className="mb-2">Kesinti kalemleri</h6>
                    <Table size="sm" className="mb-3">
                      <thead>
                        <tr>
                          <th>Tip</th>
                          <th>Tutar</th>
                          <th>Kaynak</th>
                          <th>Açıklama</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.deductions.map((d) => (
                          <tr key={d.id}>
                            <td>{d.type}</td>
                            <td>{formatMoney(d.amount)}</td>
                            <td>—</td>
                            <td>{d.description ?? '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </>
                )}
                {data.commissionItems && data.commissionItems.length > 0 && (
                  <>
                    <h6 className="mb-2">Prim kalemleri (Closing & Prim)</h6>
                    <Table size="sm" className="mb-0">
                      <thead>
                        <tr>
                          <th>Kural</th>
                          <th>Tutar</th>
                          <th>Kapanış / Kaynak</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.commissionItems.map((c) => (
                          <tr key={c.id}>
                            <td>{c.ruleName ?? '-'}</td>
                            <td>{formatMoney(c.amount)}</td>
                            <td>{c.closingRecord ? `${c.closingRecord.closingDate?.slice(0, 10)} — ${formatMoney(Number(c.closingRecord.commissionAmount))}` : 'CLOSING'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </>
                )}
                {(!data.deductions || data.deductions.length === 0) && (!data.commissionItems || data.commissionItems.length === 0) && (
                  <p className="text-muted mb-0">Kalem yok.</p>
                )}
              </Tab.Pane>
              <Tab.Pane eventKey="ekler">
                <p className="text-muted mb-0">Ekler (pdf, dekont) alanı ileride eklenecek.</p>
              </Tab.Pane>
              <Tab.Pane eventKey="onay">
                <p className="text-muted mb-0">Onay geçmişi (log) ileride eklenecek.</p>
              </Tab.Pane>
            </Tab.Content>
          </Tab.Container>
        </Card.Body>
      </Card>

      <div className="mt-3">
        {onBackToList ? (
          <button type="button" className="btn btn-link link-primary p-0" onClick={onBackToList}>← Bordro listesine dön</button>
        ) : (
          <Link href="/panel/finans/bordro/liste">← Bordro listesine dön</Link>
        )}
      </div>
    </>
  )
}
