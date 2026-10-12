import { serverRecordScope } from '@/lib/server-record-scope'
import { canChangeProperty } from '@/lib/access-control'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import Link from 'next/link'
import { Prisma } from '@prisma/client'
import { Card, CardBody, CardFooter, Col, Row } from 'react-bootstrap'
import propertiesPlaceholder from '@/assets/images/properties/p-1.jpg'
import PropertyGridImage from './PropertyGridImage'
import PropertyDeleteButton from '../../components/PropertyDeleteButton'
import PropertySoldButton from '../../components/PropertySoldButton'
import PropertyArchiveActionsButton from '../../components/PropertyArchiveActionsButton'
import { resolveMediaUrl } from '@/lib/mediaRef'

type PropertyCardItem = {
  id: string
  name: string
  location: string
  imageSrc: string | null
  icon: string
  beds: number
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

type FilterMode = 'all' | 'sale' | 'rent' | 'sold'

type Props = {
  filter: FilterMode
  city?: string
  district?: string
  minPrice?: number
  maxPrice?: number
}

const PropertiesCard = ({
  bath,
  beds,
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
            <p className="text-muted mb-0 small">{location}</p>
          </div>
        </div>
        <Row className="mt-2 g-2">
          <Col lg={4} xs={4}>
            <span className="badge bg-light-subtle text-muted border fs-12">
              <span className="fs-16">
                <IconifyIcon icon="solar:bed-broken" className="align-middle" />
              </span>
              &nbsp;{beds} Oda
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
                <PropertySoldButton propertyId={id} />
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
  switch (type) {
    case 'Kiralik':
    case 'Rent':
      return { variant: 'success', typeLabel: 'Kiralık' }
    case 'Satilik':
    case 'Sale':
      return { variant: 'primary', typeLabel: 'Satılık' }
    case 'Gunluk Kiralik':
      return { variant: 'info', typeLabel: 'Günlük Kiralık' }
    case 'Devren':
      return { variant: 'warning', typeLabel: 'Devren' }
    default:
      return { variant: 'secondary', typeLabel: type || 'İlan' }
  }
}

const PropertiesData = async ({ filter, city, district, minPrice, maxPrice }: Props) => {
  let list: Awaited<ReturnType<typeof prisma.property.findMany>> = []
  let hasDbTimeout = false
  const scope = await serverRecordScope()
  const whereAnd: Prisma.PropertyWhereInput[] = scope.all ? [] : [{ OR: [{ portfolioAdvisorId: scope.id }, { uploadedById: scope.id }] }]
  if (filter === 'sold') {
    whereAnd.push({ OR: [{ status: 'Sold' }, { deletedAt: { not: null } }] })
  } else if (filter === 'sale') {
    whereAnd.push({ deletedAt: null }, { OR: [{ type: 'Sale' }, { type: 'Satilik' }] })
  } else if (filter === 'rent') {
    whereAnd.push({ deletedAt: null }, { OR: [{ type: 'Rent' }, { type: 'Kiralik' }] })
  } else {
    whereAnd.push({ deletedAt: null })
  }
  if (city) whereAnd.push({ city: { contains: city, mode: 'insensitive' } })
  if (district) whereAnd.push({ district: { contains: district, mode: 'insensitive' } })
  if (minPrice != null) whereAnd.push({ price: { gte: minPrice } })
  if (maxPrice != null) whereAnd.push({ price: { lte: maxPrice } })
  const where: Prisma.PropertyWhereInput = whereAnd.length ? { AND: whereAnd } : {}
  try {
    list = await prisma.property.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
  } catch (error) {
    if (isPrismaTimeoutError(error)) {
      hasDbTimeout = true
    } else {
      throw error
    }
  }

  const propertiesData: PropertyCardItem[] = list.map((p) => {
    const { variant, typeLabel } = mapTypeToVariantAndLabel(p.type)
    const location = [p.address, p.neighborhood, p.district, p.city].filter(Boolean).join(', ') || 'Konum girilmedi'
    const price =
      p.price != null
        ? `${Number(p.price).toLocaleString('tr-TR')} ${p.currency && p.currency !== 'USD' ? p.currency : 'TL'}`
        : 'Fiyat sorulur'
    const imageSrc = resolveMediaUrl(p.mainimage)
    return {
      id: p.id,
      name: p.title,
      location,
      imageSrc,
      icon: 'solar:home-bold-duotone',
      beds: p.bedrooms ?? 0,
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
    <Col xl={9} lg={12}>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <Link href="/property/grid?filter=all" className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`}>
          Tum Ilanlar
        </Link>
        <Link href="/property/grid?filter=sale" className={`btn btn-sm ${filter === 'sale' ? 'btn-primary' : 'btn-outline-primary'}`}>
          Satilik
        </Link>
        <Link href="/property/grid?filter=rent" className={`btn btn-sm ${filter === 'rent' ? 'btn-primary' : 'btn-outline-primary'}`}>
          Kiralik
        </Link>
        <Link href="/property/grid?filter=sold" className={`btn btn-sm ${filter === 'sold' ? 'btn-primary' : 'btn-outline-primary'}`}>
          Satildi (Arsiv)
        </Link>
      </div>
      {hasDbTimeout && (
        <div className="alert alert-warning mb-3" role="alert">
          Veritabani baglantisi zaman asimina ugradi. Lutfen baglantiyi kontrol edip sayfayi yenileyin.
        </div>
      )}
      <Row className="g-3">
        {propertiesData.length === 0 ? (
          <Col xs={12}>
            <div className="text-center py-5 text-muted">
              <IconifyIcon icon="solar:home-2-bold-duotone" width={48} height={48} className="mb-2" />
              <p className="mb-0">Henüz ilan bulunmuyor.</p>
              <Link href="/property/add" className="btn btn-primary mt-3">
                İlan Ekle
              </Link>
            </div>
          </Col>
        ) : (
          propertiesData.map((item) => (
            <Col lg={4} md={6} key={item.id} className="d-flex">
              <PropertiesCard {...item} />
            </Col>
          ))
        )}
      </Row>
      {propertiesData.length > 0 && (
        <div className="p-3 border-top">
          <nav aria-label="Sayfa gezintisi">
            <ul className="pagination justify-content-end mb-0">
              <li className="page-item disabled">
                <span className="page-link">Önceki</span>
              </li>
              <li className="page-item active">
                <span className="page-link">1</span>
              </li>
              <li className="page-item disabled">
                <span className="page-link">Sonraki</span>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </Col>
  )
}

export default PropertiesData
