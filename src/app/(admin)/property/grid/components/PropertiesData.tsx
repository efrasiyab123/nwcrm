import { serverRecordScope } from '@/lib/server-record-scope'
import { canChangeProperty } from '@/lib/access-control'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import Link from 'next/link'
import { Card, CardBody, CardFooter, Col, Row } from 'react-bootstrap'
import propertiesPlaceholder from '@/assets/images/properties/p-1.jpg'
import PropertyGridImage from './PropertyGridImage'
import PropertyDeleteButton from '../../components/PropertyDeleteButton'
import PropertySoldButton from '../../components/PropertySoldButton'
import PropertyArchiveActionsButton from '../../components/PropertyArchiveActionsButton'
import { resolveMediaUrl } from '@/lib/mediaRef'
import { PROPERTY_PAGE_SIZE, buildPropertyListWhere, parsePropertyListParams, propertyListOrderBy, propertyListQuery } from '@/lib/property-list-where'
import { canonicalListingKind, listingKindLabel, propertyTypeLabel } from '@/lib/property-taxonomy'
import PropertyPagination from '../../components/PropertyPagination'
import PropertyResultsMap from '../../components/PropertyResultsMap'

type PropertyCardItem = {
  id: string
  name: string
  location: string
  imageSrc: string | null
  icon: string
  beds: string
  kind: string
  rawPrice: number | null
  currency: string | null
  advisorId: string | null
  bath: number
  size: number
  flor: number
  price: string
  type: string
  typeLabel: string
  variant: string
  save?: boolean
  isArchived: boolean
  canEdit: boolean
  canDelete: boolean
}

type Props = { raw: Record<string, string | string[] | undefined> }

const PropertiesCard = ({
  bath,
  beds,
  kind,
  rawPrice,
  currency,
  advisorId,
  flor,
  size: ft,
  icon,
  id,
  location,
  name,
  price,
  typeLabel,
  variant,
  save,
  imageSrc,
  isArchived,
  canEdit,
  canDelete,
}: PropertyCardItem) => {
  return (
    <Card className="overflow-hidden h-100 d-flex flex-column">
      <div className="position-relative flex-shrink-0" style={{ aspectRatio: '400/260' }}>
        <PropertyGridImage
          src={imageSrc}
          alt={name}
          className="img-fluid rounded-top w-100 h-100 object-fit-cover"
        />
        <span className="position-absolute top-0 start-0 p-1">
          {save ? (
            <button
              type="button"
              className="btn btn-warning avatar-sm d-inline-flex align-items-center justify-content-center fs-20 rounded text-light"
            >
              <span>
                <IconifyIcon icon="solar:bookmark-broken" />
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="btn bg-warning-subtle avatar-sm d-inline-flex align-items-center justify-content-center fs-20 rounded text-warning"
            >
              <span>
                <IconifyIcon icon="solar:bookmark-broken" />
              </span>
            </button>
          )}
        </span>
        <span className="position-absolute top-0 end-0 p-1">
          <span className={`badge bg-${variant} text-white fs-13`}>{typeLabel}</span>
        </span>
      </div>
      <CardBody className="d-flex flex-column flex-grow-1">
        <div className="d-flex align-items-center gap-2">
          <div className="avatar bg-light rounded flex-centered">
            <IconifyIcon icon={icon} width={24} height={24} className="fs-24 text-primary" />
          </div>
          <div className="min-w-0">
            <Link href={`/property/details/${id}`} className="text-dark fw-medium fs-16 text-decoration-none">
              {name}
            </Link>
            <p className="text-muted mb-0 small">
              {kind} · {location}
            </p>
          </div>
        </div>
        <Row className="mt-2 g-2">
          <Col lg={4} xs={4}>
            <span className="badge bg-light-subtle text-muted border fs-12">
              <span className="fs-16">
                <IconifyIcon icon="solar:bed-broken" className="align-middle" />
              </span>
              &nbsp;{beds}
            </span>
          </Col>
          <Col lg={4} xs={4}>
            <span className="badge bg-light-subtle text-muted border fs-12">
              <span className="fs-16">
                <IconifyIcon icon="solar:bath-broken" className="align-middle" />
              </span>
              &nbsp;{bath} Banyo
            </span>
          </Col>
          <Col lg={4} xs={4}>
            <span className="badge bg-light-subtle text-muted border fs-12">
              <span className="fs-16">
                <IconifyIcon icon="solar:scale-broken" className="align-middle" />
              </span>
              &nbsp;{ft} m²
            </span>
          </Col>
          <Col lg={4} xs={4}>
            <span className="badge bg-light-subtle text-muted border fs-12">
              <span className="fs-16">
                <IconifyIcon icon="solar:double-alt-arrow-up-broken" className="align-middle" />
              </span>
              &nbsp;{flor}. Kat
            </span>
          </Col>
        </Row>
      </CardBody>
      <CardFooter className="bg-light-subtle border-top mt-auto">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <p className="fw-medium text-dark fs-16 mb-0">{price}</p>
          <div className="d-flex align-items-center gap-1">
            <Link href={`/property/details/${id}`} className="btn btn-sm btn-soft-primary">
              Detay
            </Link>
            {canEdit && <Link href={`/property/edit/${id}`} className="btn btn-sm btn-soft-primary" title="Düzenle">
              <IconifyIcon icon="solar:pen-2-broken" className="fs-18" />
            </Link>}
            {canEdit && (isArchived ? (
              <PropertyArchiveActionsButton propertyId={id} canDelete={canDelete} compact />
            ) : (
              <>
                <PropertySoldButton propertyId={id} price={rawPrice} currency={currency} advisorId={advisorId} />
                {canDelete && <PropertyDeleteButton propertyId={id} />}
              </>
            ))}
          </div>
        </div>
      </CardFooter>
    </Card>
  )
}

function mapTypeToVariantAndLabel(type: string | null): { variant: string; typeLabel: string } {
  const kind = canonicalListingKind(type)
  const variant = kind === 'Kiralik' ? 'success' : kind === 'Satilik' ? 'primary' : kind === 'Gunluk Kiralik' ? 'info' : kind === 'Devren' ? 'warning' : 'secondary'
  return { variant, typeLabel: listingKindLabel(type) || 'İlan' }
}

const PropertiesData = async ({ raw }: Props) => {
  const params = parsePropertyListParams(raw)
  const where = buildPropertyListWhere(params)
  const isMap = params.view === 'map'
  let list: Awaited<ReturnType<typeof prisma.property.findMany>> = []
  let total = 0
  let hasDbTimeout = false
  const scope = await serverRecordScope()
  try {
    total = await prisma.property.count({ where })
    list = await prisma.property.findMany({
      where,
      orderBy: propertyListOrderBy(params.sort),
      // The map shows every match (up to 500); the cards are paged.
      skip: isMap ? 0 : (params.page - 1) * PROPERTY_PAGE_SIZE,
      take: isMap ? 500 : PROPERTY_PAGE_SIZE,
    })
  } catch (error) {
    if (isPrismaTimeoutError(error)) {
      hasDbTimeout = true
    } else {
      throw error
    }
  }
  const totalPages = Math.max(1, Math.ceil(total / PROPERTY_PAGE_SIZE))

  const propertiesData: PropertyCardItem[] = list.map((p) => {
    const { variant, typeLabel } = mapTypeToVariantAndLabel(p.type)
    const location = [p.address, p.neighborhood, p.district, p.city].filter(Boolean).join(', ') || 'Konum girilmedi'
    const price =
      p.price != null
        ? `${Number(p.price).toLocaleString('tr-TR')} ${p.currency === 'TRY' || !p.currency ? 'TL' : p.currency}`
        : 'Fiyat sorulur'
    const imageSrc = resolveMediaUrl(p.mainimage)
    return {
      id: p.id,
      name: p.title,
      location,
      imageSrc,
      icon: 'solar:home-bold-duotone',
      beds: p.rooms || (p.bedrooms != null ? `${p.bedrooms} Oda` : '- Oda'),
      kind: propertyTypeLabel(p.propertyType),
      rawPrice: p.price,
      currency: p.currency,
      advisorId: p.portfolioAdvisorId,
      bath: p.bathrooms ?? 0,
      size: p.sqftGross ? Math.round(p.sqftGross) : 0,
      flor: p.floor ?? 0,
      price,
      type: p.type || 'Sale',
      typeLabel,
      variant,
      save: false,
      isArchived: p.deletedAt != null,
      canEdit: canChangeProperty(scope.member, p),
      canDelete: canChangeProperty(scope.member, p, 'sil'),
    }
  })

  return (
    <Col xs={12}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <span className="text-muted">{total.toLocaleString('tr-TR')} ilan bulundu</span>
        <div className="d-flex gap-2">
          <Link href={`/property/grid${propertyListQuery(raw, { view: null, page: null })}`} className={`btn btn-sm ${isMap ? 'btn-outline-primary' : 'btn-primary'}`}>
            Fotoğraflı
          </Link>
          <Link href={`/property/list${propertyListQuery(raw, { view: null, page: null })}`} className="btn btn-sm btn-outline-primary">
            Liste
          </Link>
          <Link href={`/property/grid${propertyListQuery(raw, { view: 'map', page: null })}`} className={`btn btn-sm ${isMap ? 'btn-primary' : 'btn-outline-primary'}`}>
            Harita
          </Link>
        </div>
      </div>
      {hasDbTimeout && (
        <div className="alert alert-warning mb-3" role="alert">
          Veritabanı bağlantısı zaman aşımına uğradı. Lütfen bağlantıyı kontrol edip sayfayı yenileyin.
        </div>
      )}
      {isMap && propertiesData.length > 0 && (
        <div className="mb-3">
          <PropertyResultsMap points={list.map((p) => ({ id: p.id, title: p.title, latitude: p.latitude, longitude: p.longitude }))} />
        </div>
      )}
      <Row className={isMap ? 'g-3 d-none' : 'g-3'}>
        {propertiesData.length === 0 ? (
          <Col xs={12}>
            <div className="text-center py-5 text-muted">
              <IconifyIcon icon="solar:home-2-bold-duotone" width={48} height={48} className="mb-2" />
              <p className="mb-0">{total === 0 && Object.keys(raw).length ? 'Bu filtrelere uyan ilan yok.' : 'Henüz ilan bulunmuyor.'}</p>
              <Link href="/property/add" className="btn btn-primary mt-3">
                İlan Ekle
              </Link>
            </div>
          </Col>
        ) : (
          propertiesData.map((item) => (
            <Col xl={3} lg={4} md={6} key={item.id} className="d-flex">
              <PropertiesCard {...item} />
            </Col>
          ))
        )}
      </Row>
      {!isMap && propertiesData.length > 0 && <PropertyPagination basePath="/property/grid" raw={raw} page={params.page} totalPages={totalPages} total={total} />}
    </Col>
  )
}

export default PropertiesData
