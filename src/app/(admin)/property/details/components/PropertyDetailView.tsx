import SalesWorkspace from '@/components/crm/SalesWorkspace'
import { listingKindLabel, propertyTypeLabel } from '@/lib/property-taxonomy'
import MeetingTimeline from '@/components/crm/MeetingTimeline'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import Link from 'next/link'
import { Button, Card, CardBody, Col, Row } from 'react-bootstrap'
import type { Property } from '@prisma/client'
import PropertyDetailGallery from './PropertyDetailGallery'
import PropertyDetailPromoVideo from './PropertyDetailPromoVideo'
import PropertyDeleteButton from '../../components/PropertyDeleteButton'
import PropertyFieldInspectionBand from './PropertyFieldInspectionBand'
import PropertyDetailMap from './PropertyDetailMap'
import { parseExtraImageUrlRefs, resolvePhotoPreview } from '@/lib/mediaRef'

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

type Props = {
  property: Property & {
    images: { id: string; url: string }[]
    documents: { id: string; title: string; description: string | null; url: string }[]
    features: { id: string; name: string; isInternal: boolean }[]
  }
  presentation?: boolean
  canEdit?: boolean
  canDelete?: boolean
  latestInspection?: InspectionSummary
  lienAlert?: { activeCount: number; remainingAmount: number; blockingCount: number }
}

/** Extra fields a customer may see on the presentation page; everything else stays internal. */
const PUBLIC_EXTRA_KEYS = [
  'adaNo', 'parselNo', 'paftaNo', 'permitStatus', 'hasEnergyCert', 'energyClass', 'tenantStatus', 'ownershipStatus',
  'wcCount', 'balconyCount', 'furnished', 'usageStatus', 'inSite', 'siteName', 'dues', 'creditEligible', 'swapAllowed',
  'zoningStatus', 'landDeedStatus', 'kaks', 'taks', 'gabari', 'roadFrontage', 'katKarsiligi',
  'frontageWidth', 'ceilingHeight', 'storageArea', 'sectionCount', 'roomCapacity', 'tourismLicense',
  'closedArea', 'openArea', 'powerKva', 'floorLoad',
]

const typeLabel = (type: string | null) => listingKindLabel(type) || 'İlan'

export default function PropertyDetailView({ property, presentation = true, canEdit = false, canDelete = false, latestInspection = null, lienAlert }: Props) {
  const location = [property.address, property.neighborhood, property.district, property.city].filter(Boolean).join(', ') || 'Konum girilmedi'
  const hasCoordinates = property.latitude != null && property.longitude != null
  const priceStr = property.price != null ? `${Number(property.price).toLocaleString('tr-TR')} ${property.currency || 'TL'}` : 'Fiyat sorulur'

  const extra = (property.extra ?? {}) as Record<string, unknown>
  const extraImageRefs = parseExtraImageUrlRefs(extra)
  const floorPlanUrl = typeof extra.floorPlan === 'string' ? resolvePhotoPreview(extra.floorPlan, 1280) : null
  const isSold = property.status === 'Sold' || property.deletedAt != null
  const soldTo = typeof extra.soldTo === 'string' ? extra.soldTo : null
  const archiveReasonLabel =
    typeof extra.archiveReasonLabel === 'string' ? extra.archiveReasonLabel : property.status === 'Sold' ? 'Satıldı' : 'Arşive alındı'
  const archiveNote = typeof extra.archiveNote === 'string' ? extra.archiveNote : null
  const soldAtRaw = typeof extra.soldAt === 'string' ? extra.soldAt : null
  const soldAtText = soldAtRaw ? new Date(soldAtRaw).toLocaleString('tr-TR') : null

  const detailItems: { key: string; label: string; value: unknown }[] = [
    { key: 'listingType', label: 'İlan türü', value: typeLabel(property.type) },
    { key: 'propertyType', label: 'Gayrimenkul tipi', value: propertyTypeLabel(property.propertyType) },
    { key: 'status', label: 'Durum', value: property.status },
    {
      key: 'publishOnWebsite',
      label: 'Web sitesinde yayın',
      value: property.publishOnWebsite === false ? 'Hayır (yalnızca CRM)' : 'Evet',
    },
    { key: 'rooms', label: 'Oda + Salon', value: property.rooms },
    { key: 'bedrooms', label: 'Oda sayısı', value: property.rooms ? null : property.bedrooms },
    { key: 'bathrooms', label: 'Banyo', value: property.bathrooms },
    { key: 'sqftGross', label: 'm² (Brüt)', value: property.sqftGross != null ? Math.round(property.sqftGross) : null },
    { key: 'sqftNet', label: 'm² (Net)', value: property.sqftNet },
    { key: 'floor', label: 'Kat', value: property.floor },
    { key: 'totalFloors', label: 'Toplam kat', value: property.totalFloors },
    { key: 'buildingAge', label: 'Bina yaşı', value: property.buildingAge },
    { key: 'heating', label: 'Isıtma', value: property.heating },
    { key: 'facade', label: 'Cephe', value: property.facade },
    { key: 'country', label: 'Ülke', value: property.country },
    { key: 'city', label: 'İl', value: property.city },
    { key: 'district', label: 'İlçe', value: property.district },
    { key: 'neighborhood', label: 'Mahalle', value: property.neighborhood },
    { key: 'address', label: 'Adres', value: property.address },
    { key: 'zipCode', label: 'Posta kodu', value: property.zipCode },
    { key: 'latitude', label: 'Enlem', value: property.latitude },
    { key: 'longitude', label: 'Boylam', value: property.longitude },
    { key: 'deedStatus', label: 'Tapu durumu', value: property.deedStatus },
    { key: 'legalNotes', label: 'Hukuki notlar', value: property.legalNotes },
    { key: 'commissionRate', label: 'Komisyon oranı (%)', value: property.commissionRate },
    { key: 'commissionAmount', label: 'Komisyon tutarı', value: property.commissionAmount },
    { key: 'financialNote', label: 'Finansal not', value: property.financialNote },
    { key: 'ownerName', label: 'Mülk sahibi', value: property.ownerName },
    { key: 'ownerPhone', label: 'Mülk sahibi telefon', value: property.ownerPhone },
    { key: 'ownerEmail', label: 'Mülk sahibi e-posta', value: property.ownerEmail },
  ]

  const extraLabels: Record<string, string> = {
    adaNo: 'Ada No',
    parselNo: 'Parsel No',
    paftaNo: 'Pafta No',
    authorityStatus: 'Yetki Durumu',
    authorityEndDate: 'Yetki Bitiş Tarihi',
    contractType: 'Sözleşme Tipi',
    authorityDocumentNo: 'Yetki Belgesi No',
    acquisitionDate: 'Edinim/Alış Tarihi',
    deedPrice: 'Tapu Bedeli (Alış)',
    ownershipStatus: 'Mülkiyet Durumu',
    parcelLink: 'Parsel Sorgu Linki',
    zoningLink: 'E-İmar Linki',
    gmapsLink: 'Google Maps Linki',
    virtualTourUrl: '360° Sanal Tur',
    declaration: 'Beyan Var',
    rayicValue: 'Rayiç Bedel',
    taxDebt: 'Vergi Borcu',
    permitStatus: 'Ruhsat Durumu',
    hasEnergyCert: 'Enerji Kimlik',
    energyCertificateNo: 'Enerji Kimlik No',
    energyClass: 'Enerji Sınıfı',
    energyDate: 'Enerji Belge Tarihi',
    energyIssuer: 'Enerji Belge Düzenleyen',
    contractorNotes: 'Müteahhitlik Notları',
    tenantStatus: 'Kiracı Durumu',
    tenantMoveIn: 'Kiracı Giriş Tarihi',
    tenantName: 'Kiracı Adı',
    tenantPhone: 'Kiracı Telefon',
    tenantRent: 'Aylık Kira',
    tenantContractStart: 'Kiracı Sözleşme Başlangıç',
    tenantContractEnd: 'Kiracı Sözleşme Bitiş',
    tenantDeposit: 'Kiracı Depozito',
    tenantNote: 'Kiracı Notu',
    mortgageAmount: 'İpotek Tutarı',
    hasLien: 'Haciz Durumu',
    lienAmount: 'Haciz Tutarı',
    lienCreditor: 'Haciz Alacaklı/Kurum',
    lienFileNo: 'Haciz Dosya No',
    lienDetails: 'Haciz Detayı',
    duesDebt: 'Site/Aidat Borcu',
    valuationStatus: 'Eksper Raporu Var mı',
    valuationAmount: 'Değerleme Tutarı',
    wcCount: 'WC Sayısı',
    balconyCount: 'Balkon Sayısı',
    furnished: 'Eşyalı',
    usageStatus: 'Kullanım Durumu',
    inSite: 'Site İçinde',
    siteName: 'Site Adı',
    dues: 'Aidat',
    creditEligible: 'Krediye Uygun',
    swapAllowed: 'Takas',
    zoningStatus: 'İmar Durumu',
    landDeedStatus: 'Arsa Tapu Durumu',
    kaks: 'Emsal (KAKS)',
    taks: 'TAKS',
    gabari: 'Gabari / Kat İzni',
    roadFrontage: 'Yola Cephe (m)',
    pricePerSqm: 'm² Birim Fiyatı',
    katKarsiligi: 'Kat Karşılığı',
    frontageWidth: 'Cephe Genişliği (m)',
    ceilingHeight: 'Tavan Yüksekliği (m)',
    storageArea: 'Depo Alanı (m²)',
    sectionCount: 'Bölüm / Oda Sayısı',
    monthlyRentIncome: 'Aylık Kira Getirisi',
    transferFee: 'Devir Bedeli',
    roomCapacity: 'Oda / Yatak Kapasitesi',
    tourismLicense: 'Tesis Belgesi',
    closedArea: 'Kapalı Alan (m²)',
    openArea: 'Açık Alan (m²)',
    powerKva: 'Elektrik Gücü (kVA)',
    floorLoad: 'Zemin Taşıma (ton/m²)',
    soldTo: 'Satılan Kişi',
    soldAt: 'Satış Tarihi',
    soldToCustomerId: 'Satın Alan Müşteri ID',
  }

  const skippedExtraKeys = new Set([
    'coverPhotoName',
    'floorPlan',
    'nearbyDistances',
    'imageUrls',
    'addressQuery',
    'featuresFacade',
    'featuresView',
    'featuresInterior',
    'featuresAccessibility',
    'featuresExterior',
    'featuresNeighborhood',
    'featuresRestrictions',
    'featuresLand',
    'featuresIndustrial',
  ])

  const featuresFromExtra: { label: string; values: string[] }[] = [
    { label: 'Cephe', values: Array.isArray(extra.featuresFacade) ? (extra.featuresFacade as string[]) : [] },
    { label: 'Manzara', values: Array.isArray(extra.featuresView) ? (extra.featuresView as string[]) : [] },
    { label: 'İç Özellikler', values: Array.isArray(extra.featuresInterior) ? (extra.featuresInterior as string[]) : [] },
    { label: 'Engelli Uygunluk', values: Array.isArray(extra.featuresAccessibility) ? (extra.featuresAccessibility as string[]) : [] },
    { label: 'Dış Özellikler', values: Array.isArray(extra.featuresExterior) ? (extra.featuresExterior as string[]) : [] },
    { label: 'Muhit', values: Array.isArray(extra.featuresNeighborhood) ? (extra.featuresNeighborhood as string[]) : [] },
    { label: 'Altyapı', values: Array.isArray(extra.featuresLand) ? (extra.featuresLand as string[]) : [] },
    { label: 'Sanayi Özellikleri', values: Array.isArray(extra.featuresIndustrial) ? (extra.featuresIndustrial as string[]) : [] },
    { label: 'Kısıtlama/Şerhler', values: Array.isArray(extra.featuresRestrictions) ? (extra.featuresRestrictions as string[]) : [] },
  ]

  const formatDetailValue = (value: unknown) => {
    if (value == null) return null
    if (typeof value === 'boolean') return value ? 'Evet' : 'Hayır'
    if (typeof value === 'number') return Number.isFinite(value) ? value.toLocaleString('tr-TR') : null
    if (Array.isArray(value)) return value.length ? value.join(', ') : null
    if (typeof value === 'object') return JSON.stringify(value)
    const t = String(value).trim()
    return t || null
  }

  const isLinkLike = (_key: string, value: string) => /^https?:\/\//i.test(value)

  return (
    <Col xl={presentation ? 12 : 9} lg={presentation ? 12 : 8}>
      <Card>
        <CardBody>
          <div className="position-relative">
            <PropertyDetailGallery
              mainimage={property.mainimage}
              images={property.images ?? []}
              extraImageRefs={extraImageRefs}
              alt={property.title}
            />
            <PropertyDetailPromoVideo promoVideo={property.promoVideo} title={property.title} />
            <span className="position-absolute top-0 start-0 p-2" style={{ zIndex: 2 }}>
              <span className="badge bg-primary text-light px-2 py-1 fs-13">{typeLabel(property.type)}</span>
            </span>
          </div>
          <div className="d-flex flex-wrap justify-content-between align-items-start my-3 gap-2">
            <div>
              <h4 className="text-dark fw-medium mb-1">{property.title}</h4>
              <p className="d-flex align-items-center gap-1 mt-1 mb-0 text-muted">
                <IconifyIcon icon="solar:map-point-wave-bold-duotone" className="fs-18 text-primary" />
                {location}
              </p>
            </div>
            {!presentation && canEdit && (
              <div className="d-flex gap-2">
                <Link href={`/property/edit/${property.id}`}>
                  <Button variant="primary" size="sm">
                    <IconifyIcon icon="solar:pen-2-broken" className="me-1" /> Düzenle
                  </Button>
                </Link>
                {canDelete && <PropertyDeleteButton propertyId={property.id} variant="danger" size="sm" />}
              </div>
            )}
          </div>
          {!presentation && isSold && (
            <div className="alert alert-warning py-2 mb-3">
              <strong>Arşiv Nedeni: {archiveReasonLabel}</strong>
              {soldTo ? ` | Alıcı: ${soldTo}` : ''}
              {soldAtText ? ` | Tarih: ${soldAtText}` : ''}
              {archiveNote ? ` | Not: ${archiveNote}` : ''}
            </div>
          )}
          <div className="d-flex align-items-center gap-2 mb-3">
            <div className="avatar-sm bg-success-subtle rounded flex-centered">
              <IconifyIcon icon="solar:wallet-money-bold-duotone" width={24} height={24} className="fs-24 text-success" />
            </div>
            <p className="fw-medium text-dark fs-18 mb-0">{priceStr}</p>
          </div>

          {!presentation && (
            <>
              <SalesWorkspace propertyId={property.id} compact />
              <MeetingTimeline propertyId={property.id} propertyTitle={property.title} />
              <PropertyFieldInspectionBand propertyId={property.id} latestInspection={latestInspection} />
              {(lienAlert?.activeCount || 0) > 0 ? (
                <div className="alert alert-danger py-2 mt-2 mb-3">
                  <strong>Uyarı:</strong> Bu taşınmaz üzerinde aktif haciz var. ({lienAlert?.activeCount} kayıt) Kalan risk:{' '}
                  {Number(lienAlert?.remainingAmount || 0).toLocaleString('tr-TR')} TL
                  {lienAlert?.blockingCount ? ` | Satışa engel kayıt: ${lienAlert.blockingCount}` : ''}
                </div>
              ) : null}
            </>
          )}

          <div className="bg-light-subtle p-2 rounded border border-dashed">
            <Row className="align-items-center text-center g-2">
              <Col xl={2} lg={3} md={6} xs={6} className="border-end">
                <p className="text-muted mb-0 fs-15 fw-medium d-flex align-items-center justify-content-center gap-1">
                  <IconifyIcon icon="solar:bed-broken" className="fs-18 text-primary" /> {property.rooms || (property.bedrooms != null ? `${property.bedrooms} Oda` : '- Oda')}
                </p>
              </Col>
              <Col xl={2} lg={3} md={6} xs={6} className="border-end">
                <p className="text-muted mb-0 fs-15 fw-medium d-flex align-items-center justify-content-center gap-1">
                  <IconifyIcon icon="solar:bath-broken" className="fs-18 text-primary" /> {property.bathrooms ?? '-'} Banyo
                </p>
              </Col>
              <Col xl={2} lg={3} md={6} xs={6} className="border-end">
                <p className="text-muted mb-0 fs-15 fw-medium d-flex align-items-center justify-content-center gap-1">
                  <IconifyIcon icon="solar:scale-broken" className="fs-18 text-primary" />{' '}
                  {property.sqftGross != null ? Math.round(property.sqftGross) : '-'} m²
                </p>
              </Col>
              <Col xl={2} lg={3} md={6} xs={6} className="border-end">
                <p className="text-muted mb-0 fs-15 fw-medium d-flex align-items-center justify-content-center gap-1">
                  <IconifyIcon icon="solar:double-alt-arrow-up-broken" className="fs-18 text-primary" /> {property.floor ?? '-'}. Kat
                </p>
              </Col>
              <Col xl={2} lg={3} md={6} xs={6}>
                <p className="text-muted mb-0 fs-15 fw-medium d-flex align-items-center justify-content-center gap-1">
                  <IconifyIcon icon="solar:home-2-bold-duotone" className="fs-18 text-primary" /> {propertyTypeLabel(property.propertyType) || '-'}
                </p>
              </Col>
            </Row>
          </div>
          <Card className="mt-3">
            <CardBody>
              <h5 className="text-dark fw-medium mb-3">Konum Haritası</h5>
              {hasCoordinates ? (
                <>
                  <PropertyDetailMap lat={Number(property.latitude)} lng={Number(property.longitude)} title={property.title} />
                  <div className="d-flex gap-2 mt-3 flex-wrap">
                    <a
                      className="btn btn-sm btn-outline-primary"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={`https://www.google.com/maps?q=${property.latitude},${property.longitude}`}>
                      Google Maps&apos;te Aç
                    </a>
                    <span className="small text-muted align-self-center">
                      Koordinat: {Number(property.latitude).toFixed(6)}, {Number(property.longitude).toFixed(6)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="text-muted">Bu ilan için henüz koordinat seçilmemiş.</div>
              )}
            </CardBody>
          </Card>
          {floorPlanUrl && (
            <Card className="mt-3">
              <CardBody>
                <h5 className="text-dark fw-medium mb-3">Kat Planı</h5>
                <a href={floorPlanUrl} target="_blank" rel="noopener noreferrer">
                  <img src={floorPlanUrl} alt={`${property.title} kat planı`} className="img-fluid rounded border" style={{ maxHeight: 420, objectFit: 'contain' }} />
                </a>
              </CardBody>
            </Card>
          )}
          {property.description && (
            <>
              <h5 className="text-dark fw-medium mt-4">Açıklama</h5>
              <p className="mt-2 text-muted">{property.description}</p>
            </>
          )}
          {!presentation && property.agentComment?.trim() ? (
            <Card className="mt-4 border-warning-subtle bg-warning-subtle">
              <CardBody>
                <h5 className="text-dark fw-medium mb-2 d-flex align-items-center gap-2">
                  <IconifyIcon icon="solar:chat-round-dots-bold" className="text-warning" />
                  Emlakçı Yorumu
                  <span className="badge bg-warning text-dark fs-11">İç not</span>
                </h5>
                <p className="mb-0 text-muted">{property.agentComment}</p>
                <p className="mb-0 mt-2 small text-muted">Bu alan müşteriye ve web sitesine gösterilmez.</p>
              </CardBody>
            </Card>
          ) : null}
          {!presentation && property.publishOnWebsite === false ? (
            <div className="alert alert-info py-2 mt-3 mb-0">Bu ilan web sitesinde yayınlanmıyor; yalnızca CRM&apos;de görünür.</div>
          ) : null}

          {/* Tüm doldurulan alanlar */}
          <Card className="mt-4">
            <CardBody>
              <h5 className="text-dark fw-medium mb-3">Tüm Detaylar</h5>
              <Row className="g-2">
                {detailItems.map((item) => {
                  if (
                    presentation &&
                    [
                      'ownerName',
                      'ownerPhone',
                      'ownerEmail',
                      'legalNotes',
                      'commissionRate',
                      'commissionAmount',
                      'financialNote',
                      'publishOnWebsite',
                    ].includes(item.key)
                  )
                    return null
                  const v = formatDetailValue(item.value)
                  if (!v) return null
                  return (
                    <Col md={6} lg={4} key={item.key}>
                      <div className="border-bottom pb-1 mb-1">
                        <span className="text-muted small">{item.label}</span>
                        <div className="fw-medium">{v}</div>
                      </div>
                    </Col>
                  )
                })}
                {Object.entries(extra).map(([key, val]) => {
                  if (val == null || skippedExtraKeys.has(key)) return null
                  if (
                    presentation &&
                    !PUBLIC_EXTRA_KEYS.includes(key)
                  )
                    return null
                  const v = formatDetailValue(val)
                  if (!v) return null
                  const label = extraLabels[key] || key
                  return (
                    <Col md={6} lg={4} key={`extra-${key}`}>
                      <div className="border-bottom pb-1 mb-1">
                        <span className="text-muted small">{label}</span>
                        {typeof v === 'string' && isLinkLike(key, v) ? (
                          <div className="fw-medium">
                            <a href={v} target="_blank" rel="noopener noreferrer" className="link-primary text-break">
                              {v}
                            </a>
                          </div>
                        ) : (
                          <div className="fw-medium">{v}</div>
                        )}
                      </div>
                    </Col>
                  )
                })}
              </Row>
            </CardBody>
          </Card>
          {property.features?.length ? (
            <Card className="mt-3">
              <CardBody>
                <h5 className="text-dark fw-medium mb-3">Özellik Kayıtları</h5>
                <div className="d-flex flex-wrap gap-2">
                  {property.features
                    .filter((f) => !presentation || !f.isInternal)
                    .map((f) => (
                      <span
                        key={f.id}
                        className={`badge ${f.isInternal ? 'bg-primary-subtle text-primary' : 'bg-success-subtle text-success'} border`}>
                        {f.name}
                      </span>
                    ))}
                </div>
              </CardBody>
            </Card>
          ) : null}
          <Card className="mt-3">
            <CardBody>
              <h5 className="text-dark fw-medium mb-3">Özellikler</h5>
              <Row className="g-3">
                {featuresFromExtra
                  .filter((group) => !presentation || group.label !== 'Kısıtlama/Şerhler')
                  .map((group) =>
                    group.values.length ? (
                      <Col lg={6} key={group.label}>
                        <div className="border rounded p-2 h-100">
                          <div className="fw-semibold mb-2">{group.label}</div>
                          <div className="d-flex flex-wrap gap-1">
                            {group.values
                              .filter((value) => typeof value === 'string')
                              .map((value) => (
                                <span key={`${group.label}-${value}`} className="badge bg-light-subtle text-dark border">
                                  {value}
                                </span>
                              ))}
                          </div>
                        </div>
                      </Col>
                    ) : null,
                  )}
              </Row>
            </CardBody>
          </Card>
          {!presentation && (
            <Card className="mt-3">
              <CardBody>
                <h5 className="text-dark fw-medium mb-3">Resmi Belgeler / Dosyalar</h5>
                {property.documents.length === 0 ? (
                  <div className="text-muted">Yüklenmiş belge bulunmuyor.</div>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {property.documents.map((doc) => (
                      <div key={doc.id} className="d-flex align-items-center justify-content-between border rounded p-2">
                        <div>
                          <div className="fw-medium">{doc.title || 'Belge'}</div>
                          {doc.description ? <div className="text-muted small">{doc.description}</div> : null}
                        </div>
                        <a href={doc.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">
                          Görüntüle
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          <div className="d-flex align-items-center justify-content-between mt-4 flex-wrap gap-2">
            <Link href="/property/grid" className="link-primary fw-medium">
              <IconifyIcon icon="ri:arrow-left-line" className="me-1" /> İlan listesine dön
            </Link>
            <p className="mb-0 text-muted small">
              <IconifyIcon icon="solar:calendar-date-broken" className="fs-18 text-primary me-1" />
              {new Date(property.createdAt).toLocaleDateString('tr-TR')}
            </p>
          </div>
        </CardBody>
      </Card>
    </Col>
  )
}
