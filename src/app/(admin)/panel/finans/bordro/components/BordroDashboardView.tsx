'use client'

import { useEffect, useState } from 'react'
import { Card, Col, Row, Form } from 'react-bootstrap'
import Link from 'next/link'
import { Button } from 'react-bootstrap'

type Period = { id: string; year: number; month: number; status: string }
type PayrollRow = {
  id: string
  totalBrut: number
  totalDeductions: number
  payableNet: number
  paidAmount: number
  period: Period
  user: { id: string; firstName: string | null; lastName: string | null }
}

type Props = {
  onNavigateToCreate?: () => void
  onNavigateToList?: () => void
  onSelectPayroll?: (id: string) => void
}

export default function BordroDashboardView({ onNavigateToCreate, onNavigateToList, onSelectPayroll }: Props) {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<string>('')
  const [payrolls, setPayrolls] = useState<PayrollRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/closing/periods')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : []
        setPeriods(list)
        if (list.length && !periodId) setPeriodId(list[0].id)
      })
      .catch(() => setPeriods([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!periodId) {
      setPayrolls([])
      return
    }
    setLoading(true)
    fetch(`/api/finans/closing/payroll?periodId=${periodId}`)
      .then((r) => r.json())
      .then((data) => setPayrolls(Array.isArray(data) ? data : []))
      .catch(() => setPayrolls([]))
      .finally(() => setLoading(false))
  }, [periodId])

  const totals = payrolls.reduce(
    (acc, p) => ({
      brut: acc.brut + p.totalBrut,
      deductions: acc.deductions + p.totalDeductions,
      netPayable: acc.netPayable + p.payableNet,
      paid: acc.paid + p.paidAmount,
    }),
    { brut: 0, deductions: 0, netPayable: 0, paid: 0 }
  )
  const kalanBorç = totals.netPayable - totals.paid
  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  return (
    <>
      <Row className="mb-3">
        <Col md={4}>
          <Form.Group>
            <Form.Label>Dönem (YYYY-MM)</Form.Label>
            <Form.Select
              value={periodId}
              onChange={(e) => setPeriodId(e.target.value)}
              disabled={loading}
            >
              <option value="">Seçin</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.year}-{String(p.month).padStart(2, '0')} ({p.status})
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>

      <Row>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Brüt Maaş</p>
              <h5 className="mb-0">{loading ? '...' : formatMoney(totals.brut)}</h5>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Ek Ödeme</p>
              <h5 className="mb-0">{loading ? '...' : formatMoney(0)}</h5>
              <small className="text-muted">prim, fazla mesai</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Kesinti</p>
              <h5 className="mb-0">{loading ? '...' : formatMoney(totals.deductions)}</h5>
              <small className="text-muted">avans, icra, mahsup</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Vergi/SGK</p>
              <h5 className="mb-0">{loading ? '...' : '—'}</h5>
              <small className="text-muted">opsiyonel</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Net Ödenecek</p>
              <h5 className="mb-0 text-primary">{loading ? '...' : formatMoney(totals.netPayable)}</h5>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Toplam Ödenen</p>
              <h5 className="mb-0">{loading ? '...' : formatMoney(totals.paid)}</h5>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Kalan Borç</p>
              <h5 className="mb-0">{loading ? '...' : formatMoney(kalanBorç)}</h5>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Card className="mt-3">
        <Card.Body>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="card-title mb-0">Seçili dönem bordro özeti</h5>
            <div>
              {onNavigateToCreate ? (
                <Button variant="outline-primary" size="sm" onClick={onNavigateToCreate}>Bordro Oluştur</Button>
              ) : (
                <Button variant="outline-primary" size="sm" asChild>
                  <Link href="/panel/finans/bordro/olustur">Bordro Oluştur</Link>
                </Button>
              )}
              {onNavigateToList ? (
                <Button variant="outline-secondary" size="sm" className="ms-2" onClick={onNavigateToList}>Listeye Git</Button>
              ) : (
                <Button variant="outline-secondary" size="sm" className="ms-2" asChild>
                  <Link href="/panel/finans/bordro/liste">Listeye Git</Link>
                </Button>
              )}
            </div>
          </div>
          {loading ? (
            <p className="text-muted">Yükleniyor...</p>
          ) : payrolls.length === 0 ? (
            <p className="text-muted">Bu dönemde bordro kaydı yok. Bordro oluştur veya dönem seçin.</p>
          ) : (
            <div className="table-responsive">
              <table className="table table-sm table-centered mb-0">
                <thead>
                  <tr>
                    <th>Personel</th>
                    <th className="text-end">Brüt</th>
                    <th className="text-end">Kesinti</th>
                    <th className="text-end">Net</th>
                    <th className="text-end">Ödenen</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {payrolls.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {onSelectPayroll ? (
                          <button type="button" className="btn btn-link link-primary p-0 border-0 text-start" onClick={() => onSelectPayroll(p.id)}>
                            {[p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.id}
                          </button>
                        ) : (
                          <Link href={`/panel/finans/bordro/${p.id}`}>
                            {[p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.id}
                          </Link>
                        )}
                      </td>
                      <td className="text-end">{formatMoney(p.totalBrut)}</td>
                      <td className="text-end">{formatMoney(p.totalDeductions)}</td>
                      <td className="text-end">{formatMoney(p.payableNet)}</td>
                      <td className="text-end">{formatMoney(p.paidAmount)}</td>
                      <td><span className="badge bg-secondary">{p.period?.status ?? '-'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card.Body>
      </Card>
    </>
  )
}
