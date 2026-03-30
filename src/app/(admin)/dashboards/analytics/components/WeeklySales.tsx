import Link from 'next/link'
import { Button, Card, CardBody, CardFooter, CardHeader, CardTitle, Col, ListGroup } from 'react-bootstrap'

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
    <Col xl={3} lg={6}>
      <Card>
        <CardHeader>
          <CardTitle as={'h4'}>En Son Eklenen İlanlar</CardTitle>
        </CardHeader>
        <CardBody>
          <ListGroup variant="flush">
            {items.length === 0 && <ListGroup.Item className="text-muted">Henuz ilan yok.</ListGroup.Item>}
            {items.map((item) => (
              <ListGroup.Item key={item.id} className="px-0">
                <div className="fw-semibold text-truncate">{item.title}</div>
                <div className="small text-muted">
                  {[item.city, item.district].filter(Boolean).join(' / ') || 'Konum yok'} -{' '}
                  {new Date(item.createdAt).toLocaleDateString('tr-TR')}
                </div>
              </ListGroup.Item>
            ))}
          </ListGroup>
        </CardBody>
        <CardFooter className="border-top d-flex align-items-center justify-content-between">
          <p className="text-muted fw-medium fs-15 mb-0">
            <span className="text-dark me-1">Toplam yeni ilan: </span>
            {items.length}
          </p>
          <div>
            <Button as={Link} href="/property/grid" variant="primary" size="sm">
              Tum ilanlar
            </Button>
          </div>
        </CardFooter>
      </Card>
    </Col>
  )
}

export default WeeklySales
