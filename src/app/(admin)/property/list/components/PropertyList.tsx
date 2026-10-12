import { serverRecordScope } from '@/lib/server-record-scope'
import { canChangeProperty } from '@/lib/access-control'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { prisma } from '@/lib/db'
import { isPrismaTimeoutError } from '@/lib/prisma-timeout'
import Link from 'next/link'
import { Prisma } from '@prisma/client'
import {
  Button,
  Card,
  CardFooter,
  CardHeader,
  CardTitle,
  Col,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Row,
} from 'react-bootstrap'
import PropertyListImage from './PropertyListImage'
import PropertyDeleteButton from '../../components/PropertyDeleteButton'
import PropertySoldButton from '../../components/PropertySoldButton'
import PropertyArchiveActionsButton from '../../components/PropertyArchiveActionsButton'
import { resolveMediaUrl } from '@/lib/mediaRef'

type FilterMode = 'all' | 'sale' | 'rent' | 'sold'

type Props = {
  filter: FilterMode
}

function typeLabel(type: string | null) {
  switch (type) {
    case 'Kiralik':
    case 'Rent':
      return 'Kiralık'
    case 'Satilik':
    case 'Sale':
      return 'Satılık'
    case 'Gunluk Kiralik':
      return 'Günlük Kiralık'
    case 'Devren':
      return 'Devren'
    default:
      return type || 'İlan'
  }
}

function typeVariant(type: string | null) {
  switch (type) {
    case 'Kiralik':
    case 'Rent':
      return 'success'
    case 'Satilik':
    case 'Sale':
      return 'warning'
    default:
      return 'secondary'
  }
}

const PropertyList = async ({ filter }: Props) => {
  let list: Awaited<ReturnType<typeof prisma.property.findMany>> = []
  let hasDbTimeout = false
  let member: Awaited<ReturnType<typeof serverRecordScope>>['member'] = null
  const where: Prisma.PropertyWhereInput =
    filter === 'sold'
      ? { OR: [{ status: 'Sold' }, { deletedAt: { not: null } }] }
      : filter === 'sale'
        ? { deletedAt: null, OR: [{ type: 'Sale' }, { type: 'Satilik' }] }
        : filter === 'rent'
          ? { deletedAt: null, OR: [{ type: 'Rent' }, { type: 'Kiralik' }] }
          : { deletedAt: null }
  try {
    const scope = await serverRecordScope()
    member = scope.member
    list = await prisma.property.findMany({
      where: { AND: [where, ...(scope.all ? [] : [{ OR: [{ portfolioAdvisorId: scope.id }, { uploadedById: scope.id }] }])] },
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

  return (
    <Row>
      <Col xl={12}>
        <div className="d-flex flex-wrap gap-2 mb-3">
          <Link href="/property/list?filter=all" className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline-primary'}`}>
            Tum Ilanlar
          </Link>
          <Link href="/property/list?filter=sale" className={`btn btn-sm ${filter === 'sale' ? 'btn-primary' : 'btn-outline-primary'}`}>
            Satilik
          </Link>
          <Link href="/property/list?filter=rent" className={`btn btn-sm ${filter === 'rent' ? 'btn-primary' : 'btn-outline-primary'}`}>
            Kiralik
          </Link>
          <Link href="/property/list?filter=sold" className={`btn btn-sm ${filter === 'sold' ? 'btn-primary' : 'btn-outline-primary'}`}>
            Satildi (Arsiv)
          </Link>
        </div>
        <Card>
          <CardHeader className="d-flex justify-content-between align-items-center border-bottom">
            <div>
              <CardTitle as="h4" className="mb-0">
                Tüm İlanlar
              </CardTitle>
            </div>
            <Dropdown>
              <DropdownToggle
                as="a"
                className="btn btn-sm btn-outline-light rounded content-none icons-center"
                data-bs-toggle="dropdown"
                aria-expanded="false"
              >
                Bu Ay <IconifyIcon className="ms-1" width={16} height={16} icon="ri:arrow-down-s-line" />
              </DropdownToggle>
              <DropdownMenu className="dropdown-menu-end">
                <DropdownItem>İndir</DropdownItem>
                <DropdownItem>Dışa Aktar</DropdownItem>
                <DropdownItem>İçe Aktar</DropdownItem>
              </DropdownMenu>
            </Dropdown>
          </CardHeader>
          <div className="table-responsive">
            <table className="table align-middle table-hover table-centered mb-0">
              <thead className="bg-light-subtle">
                <tr>
                  <th style={{ width: 20 }}>
                    <div className="form-check">
                      <input type="checkbox" className="form-check-input" id="customCheck1" />
                      <label className="form-check-label" htmlFor="customCheck1" />
                    </div>
                  </th>
                  <th>Fotoğraf &amp; İlan</th>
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
                    <td colSpan={9} className="text-center py-3">
                      <div className="alert alert-warning mb-0" role="alert">
                        Veritabani baglantisi zaman asimina ugradi. Lutfen baglantiyi kontrol edip sayfayi yenileyin.
                      </div>
                    </td>
                  </tr>
                )}
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center text-muted py-5">
                      Henüz ilan yok.
                    </td>
                  </tr>
                ) : (
                  list.map((item) => {
                    const location = [item.neighborhood, item.district, item.city].filter(Boolean).join(', ') || item.country || '-'
                    const priceStr =
                      item.price != null
                        ? `${Number(item.price).toLocaleString('tr-TR')} ${item.currency && item.currency !== 'USD' ? item.currency : 'TL'}`
                        : 'Fiyat sorulur'
                    const imgSrc = resolveMediaUrl(item.mainimage)
                    return (
                      <tr key={item.id} style={{ verticalAlign: 'middle' }}>
                        <td>
                          <div className="form-check">
                            <input type="checkbox" className="form-check-input" id={`check-${item.id}`} />
                            <label className="form-check-label" htmlFor={`check-${item.id}`} />
                          </div>
                        </td>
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
                        <td>{item.sqftGross != null ? Math.round(item.sqftGross) : '-'} m²</td>
                        <td>{item.propertyType || '-'}</td>
                        <td>
                          <span
                            className={`badge bg-${typeVariant(item.type)}-subtle text-${typeVariant(item.type)} py-1 px-2 fs-13`}
                          >
                            {typeLabel(item.type)}
                          </span>
                        </td>
                        <td>
                          <p className="mb-0">
                            <IconifyIcon icon="solar:bed-broken" className="align-middle fs-16" /> {item.bedrooms ?? '-'}
                          </p>
                        </td>
                        <td>{location}</td>
                        <td>{priceStr}</td>
                        <td>
                          <div className="d-flex gap-2">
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
                                <PropertySoldButton propertyId={item.id} />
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
            <CardFooter>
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
            </CardFooter>
          )}
        </Card>
      </Col>
    </Row>
  )
}

export default PropertyList
