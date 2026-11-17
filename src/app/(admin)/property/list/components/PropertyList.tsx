import { serverRecordScope } from '@/lib/server-record-scope'
import { canChangeProperty } from '@/lib/access-control'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import Link from 'next/link'
import { Card, CardFooter, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import PropertyListImage from './PropertyListImage'
import PropertyDeleteButton from '../../components/PropertyDeleteButton'
import PropertySoldButton from '../../components/PropertySoldButton'
import PropertyArchiveActionsButton from '../../components/PropertyArchiveActionsButton'
import { resolveMediaUrl } from '@/lib/mediaRef'
import { PROPERTY_PAGE_SIZE, buildPropertyListWhere, parsePropertyListParams, propertyListOrderBy, propertyListQuery } from '@/lib/property-list-where'
import { canonicalListingKind, listingKindLabel, propertyTypeLabel } from '@/lib/property-taxonomy'
import PropertyPagination from '../../components/PropertyPagination'

type Props = { raw: Record<string, string | string[] | undefined> }

const typeLabel = (type: string | null) => listingKindLabel(type) || 'İlan'

function typeVariant(type: string | null) {
  const kind = canonicalListingKind(type)
  return kind === 'Kiralik' ? 'success' : kind === 'Satilik' ? 'warning' : 'secondary'
}

const PropertyList = async ({ raw }: Props) => {
  const params = parsePropertyListParams(raw)
  const where = buildPropertyListWhere(params)
  let list: Awaited<ReturnType<typeof prisma.property.findMany>> = []
  let total = 0
  let hasDbTimeout = false
  let member: Awaited<ReturnType<typeof serverRecordScope>>['member'] = null
  try {
    const scope = await serverRecordScope()
    member = scope.member
    total = await prisma.property.count({ where })
    list = await prisma.property.findMany({
      where,
      orderBy: propertyListOrderBy(params.sort),
      skip: (params.page - 1) * PROPERTY_PAGE_SIZE,
      take: PROPERTY_PAGE_SIZE,
    })
  } catch (error) {
    if (isPrismaTimeoutError(error)) {
      hasDbTimeout = true
    } else {
      throw error
    }
  }

  return (
    <Row>
      <Col xl={12}>
        <Card>
          <CardHeader className="d-flex justify-content-between align-items-center border-bottom">
            <div>
              <CardTitle as="h4" className="mb-0">
                {params.archive ? 'Arşiv' : 'İlanlar'} <span className="text-muted fs-14 fw-normal">({total.toLocaleString('tr-TR')})</span>
              </CardTitle>
            </div>
            <div className="d-flex gap-2">
              <Link href={`/property/grid${propertyListQuery(raw, { page: null })}`} className="btn btn-sm btn-outline-primary">
                Fotoğraflı
              </Link>
              <Link href={`/property/grid${propertyListQuery(raw, { view: 'map', page: null })}`} className="btn btn-sm btn-outline-primary">
                Harita
              </Link>
              <Link href="/property/add" className="btn btn-sm btn-primary">
                Yeni İlan
              </Link>
            </div>
          </CardHeader>
          <div className="table-responsive">
            <table className="table align-middle table-hover table-centered mb-0">
              <thead className="bg-light-subtle">
                <tr>
                  <th style={{ minWidth: 280 }}>Fotoğraf &amp; İlan</th>
                  <th>m²</th>
                  <th>Tip</th>
                  <th>Satılık / Kiralık</th>
                  <th>Oda</th>
                  <th>Konum</th>
                  <th>Fiyat</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {hasDbTimeout && (
                  <tr>
                    <td colSpan={8} className="text-center py-3">
                      <div className="alert alert-warning mb-0" role="alert">
                        Veritabanı bağlantısı zaman aşımına uğradı. Lütfen bağlantıyı kontrol edip sayfayı yenileyin.
                      </div>
                    </td>
                  </tr>
                )}
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-5">
                      {Object.keys(raw).length ? 'Bu filtrelere uyan ilan yok.' : 'Henüz ilan yok.'}
                    </td>
                  </tr>
                ) : (
                  list.map((item) => {
                    const location = [item.neighborhood, item.district, item.city].filter(Boolean).join(', ') || item.country || '-'
                    const priceStr =
                      item.price != null
                        ? `${Number(item.price).toLocaleString('tr-TR')} ${item.currency === 'TRY' || !item.currency ? 'TL' : item.currency}`
                        : 'Fiyat sorulur'
                    const imgSrc = resolveMediaUrl(item.mainimage)
                    return (
                      <tr key={item.id} style={{ verticalAlign: 'middle' }}>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="flex-shrink-0" style={{ width: 48, height: 48 }}>
                              <PropertyListImage
                                src={imgSrc}
                                alt={item.title}
                                className="avatar-md rounded border border-light border-3 object-fit-cover"
                                width={48}
                                height={48}
                              />
                            </div>
                            <div className="min-w-0">
                              <Link href={`/property/details/${item.id}`} className="text-dark fw-medium fs-15 text-decoration-none">
                                {item.title}
                              </Link>
                            </div>
                          </div>
                        </td>
                        <td className="text-nowrap">{item.sqftGross != null ? `${Math.round(item.sqftGross).toLocaleString('tr-TR')} m²` : '—'}</td>
                        <td className="text-nowrap">{propertyTypeLabel(item.propertyType) || '—'}</td>
                        <td>
                          <span
                            className={`badge bg-${typeVariant(item.type)}-subtle text-${typeVariant(item.type)} py-1 px-2 fs-13`}
                          >
                            {typeLabel(item.type)}
                          </span>
                        </td>
                        <td>
                          <span className="text-nowrap">
                            <IconifyIcon icon="solar:bed-broken" className="align-middle fs-16" /> {item.rooms || (item.bedrooms ?? '—')}
                          </span>
                        </td>
                        <td>{location}</td>
                        <td className="text-nowrap fw-medium">{priceStr}</td>
                        <td>
                          <div className="d-flex gap-2 flex-nowrap">
                            <Link href={`/property/details/${item.id}`} className="btn btn-light btn-sm">
                                <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                              </Link>
                            {canChangeProperty(member, item) && <Link href={`/property/edit/${item.id}`} className="btn btn-soft-primary btn-sm">
                                <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                              </Link>}
                            {canChangeProperty(member, item) && (item.deletedAt ? (
                              <PropertyArchiveActionsButton propertyId={item.id} canDelete={canChangeProperty(member, item, 'sil')} compact />
                            ) : (
                              <>
                                <PropertySoldButton propertyId={item.id} price={item.price} currency={item.currency} advisorId={item.portfolioAdvisorId} />
                                {canChangeProperty(member, item, 'sil') && <PropertyDeleteButton propertyId={item.id} />}
                              </>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
          {list.length > 0 && (
            <CardFooter className="p-0">
              <PropertyPagination basePath="/property/list" raw={raw} page={params.page} totalPages={Math.max(1, Math.ceil(total / PROPERTY_PAGE_SIZE))} total={total} />
            </CardFooter>
          )}
        </Card>
      </Col>
    </Row>
  )
}

export default PropertyList
