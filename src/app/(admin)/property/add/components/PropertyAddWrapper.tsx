'use client'

import { Col, Row } from 'react-bootstrap'
import { useMemo, useState } from 'react'
import PropertyAdd from './PropertyAdd'
import PropertyAddCard from './PropertyAddCard'

type FormValues = {
  coverPhotoName?: string
  imageUrls?: string[]
  currency?: string
  type?: string
  name?: string
  propertyType?: string
  status?: string
  price?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  sqftGross?: number | null
  floor?: number | null
  address?: string
  neighborhood?: string
  district?: string
  city?: string
}

const PropertyAddWrapper = () => {
  const [preview, setPreview] = useState<FormValues>({})

  const previewAddress = useMemo(
    () => [preview.address, preview.neighborhood, preview.district, preview.city].filter(Boolean).join(', '),
    [preview.address, preview.neighborhood, preview.district, preview.city]
  )

  return (
    <Row>
      <PropertyAddCard
        coverPhotoName={preview.coverPhotoName}
        imageUrls={preview.imageUrls}
        currencyCode={preview.currency}
        listingType={preview.type}
        title={preview.name}
        propertyType={preview.propertyType}
        address={previewAddress}
        price={preview.price ?? null}
        bedrooms={preview.bedrooms ?? null}
        bathrooms={preview.bathrooms ?? null}
        sqftGross={preview.sqftGross ?? null}
        floor={preview.floor ?? null}
        status={preview.status}
      />
      <Col xl={9} lg={8}>
        <PropertyAdd onPreviewChange={setPreview} />
      </Col>
    </Row>
  )
}

export default PropertyAddWrapper
