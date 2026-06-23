import Link from 'next/link'
import { Card, CardBody, CardFooter, CardHeader, CardTitle, Col, ListGroup, ListGroupItem } from 'react-bootstrap'

type RecentProperty = {
  id: string
  title: string
  city: string | null
  district: string | null
  createdAt: Date
}

type Props = {
  items?: RecentProperty[]
}

const WeeklySales = ({ items = [] }: Props) => {
  return (
    <Col xl={5} lg={6}>
      <Card>
        <CardHeader>
          <CardTitle as={'h4'}>En Son Eklenen İlanlar</CardTitle>
        </CardHeader>
        <CardBody>
          <ListGroup variant="flush">
            {items.length === 0 && <ListGroupItem className="text-muted">Henüz ilan yok.</ListGroupItem>}
            {items.map((item) => (
              <ListGroupItem key={item.id} className="px-0">
                <div className="fw-semibold text-truncate">{item.title}</div>
                <div className="small text-muted">
                  {[item.city, item.district].filter(Boolean).join(' / ') || 'Konum yok'} -{' '}
                  {new Date(item.createdAt).toLocaleDateString('tr-TR')}
                </div>
              </ListGroupItem>
            ))}
          </ListGroup>
        </CardBody>
        <CardFooter className="border-top d-flex align-items-center justify-content-between">
          <p className="text-muted fw-medium fs-15 mb-0">
            <span className="text-dark me-1">Toplam yeni ilan: </span>
            {items.length}
          </p>
          <div>
            <Link href="/property/grid" className="btn btn-primary btn-sm">
              Tüm ilanlar
            </Link>
          </div>
        </CardFooter>
      </Card>
    </Col>
  )
}

export default WeeklySales
