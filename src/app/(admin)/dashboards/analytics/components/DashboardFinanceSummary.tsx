import Link from 'next/link'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { currency } from '@/context/constants'
import type { FinanceSummary } from '@/lib/dashboard-summaries'
import { Card, CardBody, Col, Row } from 'react-bootstrap'

type Props = {
  data: FinanceSummary
}

const formatMoney = (v: number) =>
  `${currency}${v.toLocaleString('tr-TR', { maximumFractionDigits: 0 })}`

export default function DashboardFinanceSummary({ data }: Props) {
  return (
    <Card className="mb-0">
      <CardBody>
        <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
          <div>
            <h5 className="mb-1">Bugün & Bu Ay</h5>
            <p className="text-muted small mb-0">Onaylı kasa hareketleri özeti</p>
          </div>
          <Link href="/panel/finans/kasa" className="btn btn-sm btn-outline-primary">
            Kasa detayı
          </Link>
        </div>
        <Row className="g-3">
          <Col sm={6} xl={3}>
            <div className="p-3 rounded bg-success-subtle h-100">
              <div className="text-muted small">Bugün tahsilat</div>
              <div className="fs-4 fw-bold text-success">{formatMoney(data.todayTahsilat)}</div>
            </div>
          </Col>
          <Col sm={6} xl={3}>
            <div className="p-3 rounded bg-danger-subtle h-100">
              <div className="text-muted small">Bugün ödeme</div>
              <div className="fs-4 fw-bold text-danger">{formatMoney(data.todayOdeme)}</div>
            </div>
          </Col>
          <Col sm={6} xl={3}>
            <div className="p-3 rounded bg-primary-subtle h-100">
              <div className="text-muted small">Bu ay net</div>
              <div className={`fs-4 fw-bold ${data.buAyNet >= 0 ? 'text-primary' : 'text-danger'}`}>
                {formatMoney(data.buAyNet)}
              </div>
            </div>
          </Col>
          <Col sm={6} xl={3}>
            <div className="p-3 rounded bg-light h-100">
              <div className="text-muted small d-flex align-items-center gap-1">
                <IconifyIcon icon="solar:wallet-money-broken" width={16} />
                Kasa + Banka
              </div>
              <div className="fs-5 fw-bold">{formatMoney(data.kasaBalance + data.bankaBalance)}</div>
              <div className="small text-muted mt-1">
                Kasa {formatMoney(data.kasaBalance)} · Banka {formatMoney(data.bankaBalance)}
              </div>
            </div>
          </Col>
        </Row>
      </CardBody>
    </Card>
  )
}
