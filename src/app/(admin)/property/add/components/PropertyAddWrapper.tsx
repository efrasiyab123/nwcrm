'use client'

import { Col, Row } from 'react-bootstrap'
import { useEffect, useMemo, useState } from 'react'
import PropertyAdd, { type PropertyForForm } from './PropertyAdd'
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
  const [copied, setCopied] = useState<PropertyForForm | null>(null)
  const [copyLoading, setCopyLoading] = useState(true)
  const [copyError, setCopyError] = useState('')
  const [sourceOfferId, setSourceOfferId] = useState<string | null>(null)
  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    const offerId = search.get('fromOffer')
    if (offerId) {
      // "İlana çevir": the listing form is filled from a property a customer offered us.
      fetch(`/api/crm/property-offers/${encodeURIComponent(offerId)}/listing-draft`, { cache: 'no-store' })
        .then(async (r) => {
          const d = await r.json()
          if (!r.ok) throw new Error(d.error || 'Sunulan mülk yüklenemedi')
          setCopied(d.property)
          setSourceOfferId(d.offerId)
        })
        .catch((e) => setCopyError(e.message))
        .finally(() => setCopyLoading(false))
      return
    }
    const id = search.get('copyFrom')
    if (!id) { setCopyLoading(false); return }
    fetch(`/api/properties/${encodeURIComponent(id)}`).then(async r => { const p = await r.json(); if (!r.ok) throw new Error(p.error || 'İlan yüklenemedi'); setCopied({...p, title: `${p.title} — Yeni ilan`, status: 'Draft', publishOnWebsite: false, mainimage: null, images: [], promoVideo: null, ownerCustomerId: null, ownerName: null, ownerPhone: null, ownerEmail: null, legalNotes: null, financialNote: null, documents: [], extra: null}) }).catch(e=>setCopyError(e.message)).finally(()=>setCopyLoading(false))
  }, [])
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
        {copyError && <div className="alert alert-danger">{copyError}</div>}
        {sourceOfferId && !copyLoading && (
          <div className="alert alert-info">
            Form, müşterinin sunduğu mülkten dolduruldu; mal sahibi ve fotoğraflar bağlandı. Eksikleri tamamlayıp kaydedin — ilan <strong>taslak</strong> olarak açılır, sunulan mülk de &quot;Anlaşıldı&quot; olarak işaretlenir.
          </div>
        )}
        {copyLoading ? <p>İlan formu hazırlanıyor…</p> : <PropertyAdd initialData={copied} sourceOfferId={sourceOfferId} onPreviewChange={setPreview} />}
      </Col>
    </Row>
  )
}

export default PropertyAddWrapper
