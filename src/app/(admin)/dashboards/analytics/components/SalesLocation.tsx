import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { Card, CardBody, CardHeader, CardTitle, Col, Row, Table } from 'react-bootstrap'

type AnalyticsItem = { key: string; count: number }

type Props = {
  totalVisits?: number
  uniqueSessions?: number
  repeatVisits?: number
  topReferrers?: AnalyticsItem[]
  topPaths?: AnalyticsItem[]
}

const SalesLocation = ({
  totalVisits = 0,
  uniqueSessions = 0,
  repeatVisits = 0,
  topReferrers = [],
  topPaths = [],
}: Props) => {
  return (
    <Col xl={7} lg={6}>
      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center pb-1">
          <div>
            <CardTitle as={'h4'}>Site Giriş Analitiği</CardTitle>
          </div>
          <div className="text-muted small">Canlı ziyaret özeti</div>
        </CardHeader>
        <CardBody>
          <Row>
            <Col md={4}>
              <div className="p-3 rounded bg-light-subtle h-100">
                <div className="text-muted small">Toplam giriş</div>
                <div className="fs-3 fw-bold">{totalVisits}</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="p-3 rounded bg-light-subtle h-100">
                <div className="text-muted small">Tekil oturum</div>
                <div className="fs-3 fw-bold">{uniqueSessions}</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="p-3 rounded bg-light-subtle h-100">
                <div className="text-muted small">Tekrar giriş</div>
                <div className="fs-3 fw-bold">{repeatVisits}</div>
              </div>
            </Col>
          </Row>
          <div className="mt-4">
            <h6 className="mb-2">
              <IconifyIcon icon="ri:global-line" className="me-1" />
              Nereden geldi?
            </h6>
            <Table size="sm" className="mb-3">
              <tbody>
                {(topReferrers.length ? topReferrers : [{ key: 'direct', count: 0 }]).map((item) => (
                  <tr key={`ref-${item.key}`}>
                    <td className="text-truncate" style={{ maxWidth: 280 }}>
                      {item.key}
                    </td>
                    <td className="text-end fw-semibold">{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <h6 className="mb-2">
              <IconifyIcon icon="ri:route-line" className="me-1" />
              Hangi sayfalar ziyaret edildi?
            </h6>
            <Table size="sm" className="mb-0">
              <tbody>
                {(topPaths.length ? topPaths : [{ key: '/', count: 0 }]).map((item) => (
                  <tr key={`path-${item.key}`}>
                    <td className="text-truncate" style={{ maxWidth: 280 }}>
                      {item.key}
                    </td>
                    <td className="text-end fw-semibold">{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>
    </Col>
  )
}

export default SalesLocation
