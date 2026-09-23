'use client'

import { Col, Row } from 'react-bootstrap'
import { useMemo, useState } from 'react'
import PropertyAdd from '../../add/components/PropertyAdd'
import PropertyAddCard from '../../add/components/PropertyAddCard'
import type { PropertyForForm } from '../../add/components/PropertyAdd'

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

type InspectionSummary = {
  id: string
  status: string
  debtFlag: boolean
  lienFlag: boolean
  riskLevel: string
  riskScore: number
  totalIssuesCount: number
  publicReport: { publicSlug: string } | null
} | null

export default function PropertyEditWrapper({
  property,
  latestInspection = null,
}: {
  property: PropertyForForm
  latestInspection?: InspectionSummary
}) {
  const [preview, setPreview] = useState<FormValues>({
    name: property.title,
    propertyType: property.propertyType ?? undefined,
    status: property.status ?? undefined,
    price: property.price,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    sqftGross: property.sqftGross,
    floor: property.floor,
    address: property.address ?? undefined,
    neighborhood: property.neighborhood ?? undefined,
    district: property.district ?? undefined,
    city: property.city ?? undefined,
  })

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
        <PropertyAdd
          key={property.id}
          initialData={property}
          propertyId={property.id}
          latestInspection={latestInspection}
          onPreviewChange={setPreview}
        />
      </Col>
    </Row>
  )
}
