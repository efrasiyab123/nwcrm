import Link from 'next/link'
import { Card, CardHeader, CardBody, Col } from 'react-bootstrap'

type OwnerDetailsProps = {
  property?: { id?: string; title?: string; ownerName?: string | null; ownerPhone?: string | null; ownerEmail?: string | null }
}
export default function OwnerDetails({ property }: OwnerDetailsProps) {
  const title = property?.title || 'Mülk'
  const params = new URLSearchParams({ followUp: `${title} — yer gösterimi` })
  if (property?.id) params.set('propertyId', property.id)
  return (
    <Col xl={3} lg={4}>
      <Card>
        <CardHeader>
          <h4 className="mb-0">Mülk sahibi</h4>
        </CardHeader>
        <CardBody>
          <div
            className="rounded-circle bg-primary-subtle text-primary d-flex justify-content-center align-items-center mb-3"
            style={{ width: 56, height: 56, fontSize: 22 }}>
            {property?.ownerName?.trim()[0] || '—'}
          </div>
          <h5>{property?.ownerName || 'Mülk sahibi belirtilmemiş'}</h5>
          {property?.ownerPhone && (
            <a className="d-block mt-2" href={`tel:${property.ownerPhone}`}>
              {property.ownerPhone}
            </a>
          )}
          {property?.ownerEmail && (
            <a className="d-block mt-2 text-break" href={`mailto:${property.ownerEmail}`}>
              {property.ownerEmail}
            </a>
          )}
          {!property?.ownerPhone && !property?.ownerEmail && (
            <p className="small text-muted mb-0">İletişim bilgilerini mülk düzenleme ekranından ekleyebilirsiniz.</p>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardHeader>
          <h4 className="mb-0">Yer gösterimi & takip</h4>
        </CardHeader>
        <CardBody>
          <p className="text-muted">Takvimden tarih ve sorumlu personel seçin. Planlanan gösterim iş panosunda da görünür.</p>
          <Link className="btn btn-primary w-100" href={`/pages/calendar?${params}`}>
            Yer gösterimi planla
          </Link>
          <p className="small text-muted mt-3 mb-0">Gösterim sonrasında görüşme kaydına müşterinin bu mülk için yorumunu ekleyin.</p>
        </CardBody>
      </Card>
    </Col>
  )
}
