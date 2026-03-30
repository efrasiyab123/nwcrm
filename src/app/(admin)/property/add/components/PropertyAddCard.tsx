import properties1 from '@/assets/images/properties/p-1.jpg'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { currency } from '@/context/constants'
import Image from 'next/image'
import { Card, CardBody, Col, Row } from 'react-bootstrap'

type PreviewProps = {
  title?: string
  propertyType?: string
  address?: string
  price?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  sqftGross?: number | null
  floor?: number | null
  status?: string
}

const PropertyAddCard = ({
  title,
  propertyType,
  address,
  price,
  bedrooms,
  bathrooms,
  sqftGross,
  floor,
  status,
}: PreviewProps) => {
  const displayTitle = title?.trim() || 'İlan başlığı'
  const displayType = propertyType?.trim() || 'Konut'
  const displayAddress = address?.trim() || 'Adres seçilmedi'
  const displayPrice = typeof price === 'number' && !Number.isNaN(price) ? `${currency}${price.toLocaleString('tr-TR')}` : `${currency}0`
  const displayStatus = status?.trim() || 'Durum'
  return (
    <Col xl={3} lg={4}>
      <Card>
        <CardBody>
          <div className="position-relative">
            <Image src={properties1} alt="properties" className="img-fluid rounded bg-light" />
            <span className="position-absolute top-0 end-0 p-1">
              <span className="badge bg-success text-light fs-13">{displayStatus}</span>
            </span>
          </div>
          <div className="mt-3">
            <h4 className="mb-1">
              {displayTitle}
              <span className="fs-14 text-muted ms-1">({displayType})</span>
            </h4>
            <p className="mb-1">{displayAddress}</p>
            <h5 className="text-dark fw-medium mt-3">Price :</h5>
            <h4 className="fw-semibold mt-2 text-muted">{displayPrice}</h4>
          </div>
          <Row className="mt-2 g-2">
            <Col lg={3} xs={3}>
              <span className="badge bg-light-subtle text-muted border fs-12">
                <span className="fs-16">
                  <IconifyIcon icon="solar:bed-broken" className="align-middle" />
                </span>
                &nbsp;{bedrooms ?? 0} Beds
              </span>
            </Col>
            <Col lg={3} xs={3}>
              <span className="badge bg-light-subtle text-muted border fs-12">
                <span className="fs-16">
                  <IconifyIcon icon="solar:bath-broken" className="align-middle" />
                </span>
                &nbsp;{bathrooms ?? 0} Bath
              </span>
            </Col>
            <Col lg={3} xs={3}>
              <span className="badge bg-light-subtle text-muted border fs-12">
                <span className="fs-16">
                  <IconifyIcon icon="solar:scale-broken" className="align-middle" />
                </span>
                &nbsp;{sqftGross ?? 0} m2
              </span>
            </Col>
            <Col lg={3} xs={3}>
              <span className="badge bg-light-subtle text-muted border fs-12">
                <span className="fs-16">
                  <IconifyIcon icon="solar:double-alt-arrow-up-broken" className="align-middle" />
                </span>
                &nbsp;{floor ?? 0} Floor
              </span>
            </Col>
          </Row>
        </CardBody>
      </Card>
    </Col>
  )
}

export default PropertyAddCard
