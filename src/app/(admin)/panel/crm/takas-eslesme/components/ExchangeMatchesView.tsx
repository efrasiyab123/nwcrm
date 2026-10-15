'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Alert, Badge, Card, CardBody, Col, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type Person = { id: string; name: string; phone: string; advisor: string | null }
type Side = { customer: Person; gives: string; wants: string }
type Data = {
  exchangers: number
  mutual: Array<{ a: Side; b: Side; score: number }>
  buyers: Array<Side & { buyers: Array<{ customer: Person; wants: string; score: number }>; total: number }>
}

const Who = ({ p }: { p: Person }) => (
  <>
    <Link href={`/customers/details?id=${p.id}`} className="fw-medium">
      {p.name}
    </Link>
    <span className="small text-muted ms-1">
      {p.phone}
      {p.advisor && ` · ${p.advisor}`}
    </span>
  </>
)

export default function ExchangeMatchesView() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    fetch('/api/crm/takas-eslesme', { cache: 'no-store' })
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw new Error(d.error || 'Yüklenemedi')
        setData(d)
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Yüklenemedi'))
  }, [])

  if (error) return <Alert variant="danger">{error}</Alert>
  if (!data) return <p role="status">Takas talepleri karşılaştırılıyor…</p>
  if (!data.exchangers)
    return (
      <Card className="border-0 shadow-sm">
        <CardBody className="text-center text-muted py-5">
          Henüz takas isteyen müşteri yok. Müşteri profilinde talep eklerken &quot;Karşılığında kendi mülkünü veriyor&quot; seçeneğini işaretleyin.
        </CardBody>
      </Card>
    )

  return (
    <>
      <Alert variant="info" className="small">
        {data.exchangers} takas talebi karşılaştırıldı. İlçe veya bütçe belirtilmişse mutlaka tutması gerekir. Sonuçlar ofisinizin müşterileriyle sınırlıdır.
      </Alert>

      <h5 className="mt-2">
        <IconifyIcon icon="solar:transfer-horizontal-linear" className="me-1 text-warning" />
        Karşılıklı takas fırsatları ({data.mutual.length})
      </h5>
      {!data.mutual.length ? (
        <p className="text-muted small">Şu an birbirinin aradığını veren iki müşteri yok.</p>
      ) : (
        <Row className="g-3 mb-4">
          {data.mutual.map((m, i) => (
            <Col key={i} lg={6}>
              <Card className="border-warning h-100">
                <CardBody>
                  <div className="d-flex justify-content-between mb-2">
                    <Badge bg="warning" text="dark">
                      Karşılıklı uyum %{m.score}
                    </Badge>
                  </div>
                  {[m.a, m.b].map((s, j) => (
                    <div key={j} className={j ? 'border-top pt-2 mt-2' : ''}>
                      <Who p={s.customer} />
                      <div className="small">
                        <span className="text-muted">Veriyor:</span> {s.gives}
                      </div>
                      <div className="small">
                        <span className="text-muted">Arıyor:</span> {s.wants}
                      </div>
                    </div>
                  ))}
                </CardBody>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <h5>
        <IconifyIcon icon="solar:users-group-rounded-linear" className="me-1 text-primary" />
        Takasa verilen mülklere alıcı adayları
      </h5>
      <Row className="g-3">
        {data.buyers.map((b) => (
          <Col key={b.customer.id + b.gives} lg={6}>
            <Card className="border-0 shadow-sm h-100">
              <CardBody>
                <Who p={b.customer} />
                <div className="small mb-2">
                  <span className="text-muted">Verdiği:</span> {b.gives}
                  <br />
                  <span className="text-muted">Karşılığında arıyor:</span> {b.wants}
                </div>
                {!b.total ? (
                  <p className="small text-muted mb-0">Bu mülke uyan alıcı talebi yok.</p>
                ) : (
                  <ul className="list-unstyled small mb-0">
                    {b.buyers.map((x) => (
                      <li key={x.customer.id} className="border-top py-1">
                        <Badge bg="success" className="me-1">
                          %{x.score}
                        </Badge>
                        <Who p={x.customer} />
                        <div className="text-muted">{x.wants}</div>
                      </li>
                    ))}
                    {b.total > b.buyers.length && <li className="text-muted">+{b.total - b.buyers.length} aday daha</li>}
                  </ul>
                )}
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>
    </>
  )
}
