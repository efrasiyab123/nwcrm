import Link from 'next/link'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import type { AttentionItem } from '@/lib/dashboard-summaries'
import { Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'

type Props = {
  items: AttentionItem[]
}

export default function DashboardAttentionGrid({ items }: Props) {
  return (
    <Card className="h-100">
      <CardHeader>
        <CardTitle as="h4" className="mb-0">
          Dikkat Gerektiren
        </CardTitle>
        <p className="text-muted small mb-0 mt-1">Modüllerden canlı özet</p>
      </CardHeader>
      <CardBody>
        <Row className="g-2">
          {items.map((item) => (
            <Col sm={6} key={item.key}>
              <Link
                href={item.href}
                className="d-block text-decoration-none border rounded p-3 h-100 bg-light-subtle"
              >
                <div className="d-flex align-items-start gap-2">
                  <span className={`avatar-sm bg-${item.variant || 'primary'}-subtle rounded flex-centered flex-shrink-0`}>
                    <IconifyIcon icon={item.icon} className={`text-${item.variant || 'primary'}`} width={20} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-muted small">{item.label}</div>
                    <div className="fs-4 fw-bold text-dark">{item.value.toLocaleString('tr-TR')}</div>
                    {item.hint ? <div className="small text-muted mt-1">{item.hint}</div> : null}
                  </div>
                </div>
              </Link>
            </Col>
          ))}
        </Row>
        {items.length === 0 ? (
          <div className="text-center text-muted py-4">Şu an bekleyen iş yok.</div>
        ) : null}
      </CardBody>
    </Card>
  )
}
