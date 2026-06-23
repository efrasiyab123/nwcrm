import Link from 'next/link'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import type { UpcomingItem } from '@/lib/dashboard-summaries'
import { Badge, Card, CardBody, CardHeader, CardTitle, ListGroup, ListGroupItem } from 'react-bootstrap'

type Props = {
  items: UpcomingItem[]
}

function formatWhen(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function DashboardUpcoming({ items }: Props) {
  return (
    <Card className="h-100">
      <CardHeader className="d-flex justify-content-between align-items-center">
        <div>
          <CardTitle as="h4" className="mb-0">
            Yaklaşan & Bekleyen
          </CardTitle>
          <p className="text-muted small mb-0 mt-1">Görev, tapu randevusu, destek ve hatırlatmalar</p>
        </div>
        <Link href="/panel/gorevler" className="btn btn-sm btn-outline-secondary">
          Ajanda
        </Link>
      </CardHeader>
      <CardBody className="p-0">
        {items.length === 0 ? (
          <div className="text-center text-muted py-5 px-3">Yaklaşan etkinlik veya bekleyen iş yok.</div>
        ) : (
          <ListGroup variant="flush">
            {items.map((item) => (
              <ListGroupItem key={item.id} className="px-3 py-3">
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div className="min-w-0">
                    <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                      <Badge bg="light" text="dark" className="fw-normal">
                        {item.kind}
                      </Badge>
                      {item.isOverdue ? (
                        <Badge bg="danger-subtle" text="danger">
                          Gecikmiş
                        </Badge>
                      ) : null}
                    </div>
                    <Link href={item.href} className="fw-semibold text-dark text-decoration-none d-block text-truncate">
                      {item.title}
                    </Link>
                    {item.subtitle ? <div className="small text-muted text-truncate">{item.subtitle}</div> : null}
                  </div>
                  <div className="text-end flex-shrink-0">
                    <div className="small text-muted d-flex align-items-center gap-1 justify-content-end">
                      <IconifyIcon icon="solar:calendar-linear" width={14} />
                      {formatWhen(item.date)}
                    </div>
                  </div>
                </div>
              </ListGroupItem>
            ))}
          </ListGroup>
        )}
      </CardBody>
    </Card>
  )
}
