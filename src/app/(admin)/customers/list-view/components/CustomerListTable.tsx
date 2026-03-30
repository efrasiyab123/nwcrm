'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useRouter } from 'next/navigation'
import {
  Button,
  Card,
  CardBody,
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
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import CustomerDetailModal from './CustomerDetailModal'
import PageTitle from '@/components/PageTitle'

type CustomerRow = {
  id: string
  tip: string | null
  adSoyad: string
  firmaAdi: string | null
  tcNo: string | null
  vergiNo: string | null
  vergiDairesi: string | null
  durum: string | null
  telefon: string
  telefon2: string | null
  email: string
  ulke: string | null
  sehir: string | null
  ilce: string | null
  mahalle: string | null
  adres: string | null
  kaynak: string | null
  aralikMin: string | null
  aralikMax: string | null
  puan: number | null
  etiketler: string | null
  sevmez: string | null
  ozelNot: string | null
  talepler: unknown
  timeline: unknown
  createdAt: Date
  updatedAt: Date
}

type TalepLike = {
  islemTipi?: string
  kategori?: string
  odaMin?: string
  odaMax?: string
  butceMin?: string
  butceMax?: string
  paraBirimi?: string
  minM2?: string
  maxM2?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  [key: string]: unknown
}

function taleplerOzet(talepler: unknown): string {
  if (!Array.isArray(talepler) || talepler.length === 0) return '—'
  const parts = (talepler as TalepLike[]).map((t) => {
    const p: string[] = []
    if (t.islemTipi) p.push(t.islemTipi)
    if (t.kategori) p.push(t.kategori)
    const oda = [t.odaMin, t.odaMax].filter(Boolean).join('+')
    if (oda) p.push(`${oda} oda`)
    const butce = [t.butceMin, t.butceMax].filter(Boolean).join('-')
    if (butce) p.push(`${butce} ${t.paraBirimi || ''}`.trim())
    const m2 = [t.minM2, t.maxM2].filter(Boolean).join('-')
    if (m2) p.push(`${m2}m²`)
    const konum = [t.sehir, t.ilce, t.mahalle].filter(Boolean).join(', ')
    if (konum) p.push(konum)
    return p.join(' ')
  })
  return parts.join(' | ')
}

export default function CustomerListTable({ customerData }: { customerData: CustomerRow[] }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const printHref = `/customers/list-view/print?${searchParams.toString()}`
  const [detailCustomer, setDetailCustomer] = useState<CustomerRow | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')

  const filteredCustomerData = useMemo(() => {
    const query = quickSearch.trim().toLocaleLowerCase('tr-TR')
    if (!query) return customerData

    return customerData.filter((item) => {
      const name = (item.adSoyad ?? '').toLocaleLowerCase('tr-TR')
      const phone = (item.telefon ?? '').toLocaleLowerCase('tr-TR')
      const phone2 = (item.telefon2 ?? '').toLocaleLowerCase('tr-TR')
      return name.includes(query) || phone.includes(query) || phone2.includes(query)
    })
  }, [customerData, quickSearch])

  const openDetail = (c: CustomerRow) => {
    setDetailCustomer(c)
    setShowModal(true)
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`"${name}" kaydını silmek istediğinize emin misiniz?`)) return
    try {
      const res = await fetch(`/api/customers/${id}`, { method: 'DELETE' })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) {
        alert(data.error || 'Musteri silinemedi.')
        return
      }
      router.refresh()
    } catch {
      alert('Baglanti hatasi olustu.')
    }
  }

  return (
    <>
      <PageTitle subName="Müşteriler" title="Müşteri Listesi" />
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="d-flex justify-content-between align-items-center border-bottom">
              <div>
                <CardTitle as="h4">Tüm Müşteriler</CardTitle>
                <div className="small text-muted mt-1">{filteredCustomerData.length} kayıt gösteriliyor</div>
              </div>
              <div className="d-flex gap-2 align-items-center flex-wrap justify-content-end">
                <div style={{ minWidth: 280, maxWidth: 360, width: '100%' }}>
                  <div className="position-relative">
                    <IconifyIcon
                      icon="ri:search-line"
                      className="position-absolute text-muted"
                      style={{ left: 10, top: '50%', transform: 'translateY(-50%)' }}
                    />
                    <input
                      type="text"
                      className="form-control form-control-sm ps-4"
                      placeholder="İsim veya telefon ile hızlı ara..."
                      value={quickSearch}
                      onChange={(e) => setQuickSearch(e.target.value)}
                    />
                  </div>
                </div>
                <Button variant="primary" size="sm" as={Link} href="/customers/add">
                  Yeni Müşteri
                </Button>
                <Button
                  variant="outline-primary"
                  size="sm"
                  as={Link}
                  href={printHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconifyIcon icon="solar:printer-minimalistic-bold" className="me-1" />
                  Yazdır
                </Button>
                <Dropdown>
                  <DropdownToggle
                    as="button"
                    variant="outline-light"
                    size="sm"
                    className="rounded content-none d-flex align-items-center"
                  >
                    Bu Ay <IconifyIcon className="ms-1" width={16} height={16} icon="ri:arrow-down-s-line" />
                  </DropdownToggle>
                  <DropdownMenu className="dropdown-menu-end">
                    <DropdownItem>İndir</DropdownItem>
                    <DropdownItem>Dışa aktar</DropdownItem>
                    <DropdownItem>İçe aktar</DropdownItem>
                  </DropdownMenu>
                </Dropdown>
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <div className="table-responsive">
                <table className="table align-middle text-nowrap table-hover table-centered mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
                      <th style={{ width: 20 }}>
                        <div className="form-check">
                          <input type="checkbox" className="form-check-input" id="customCheck1" />
                          <label className="form-check-label" htmlFor="customCheck1" />
                        </div>
                      </th>
                      <th>Ad Soyad</th>
                      <th>Telefon</th>
                      <th>Tip</th>
                      <th>Talepler (özet)</th>
                      <th>Durum</th>
                      <th>Kayıt Tarihi</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomerData.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="text-center text-muted py-5">
                          {customerData.length === 0 ? (
                            <>
                              Henüz müşteri yok. <Link href="/customers/add">Yeni müşteri ekleyin</Link>.
                            </>
                          ) : (
                            'Aramaya uygun müşteri bulunamadı.'
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredCustomerData.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <div className="form-check">
                              <input type="checkbox" className="form-check-input" id={`check-${item.id}`} />
                              <label className="form-check-label" htmlFor={`check-${item.id}`} />
                            </div>
                          </td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <div className="avatar-sm bg-primary-subtle rounded-circle d-flex align-items-center justify-content-center">
                                <span className="text-primary fw-semibold">{(item.adSoyad || '?')[0]}</span>
                              </div>
                              <div>
                                <Link href={`/customers/details?id=${item.id}`} className="text-dark fw-medium fs-15">
                                  {item.adSoyad}
                                </Link>
                                {item.firmaAdi ? <div className="small text-muted">{item.firmaAdi}</div> : null}
                              </div>
                            </div>
                          </td>
                          <td>{item.telefon}</td>
                          <td>{item.tip === 'Firma' ? 'Firma' : 'Kişi'}</td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-link p-0 text-start text-decoration-none border-0 bg-transparent w-100 text-dark"
                              style={{ cursor: 'pointer', maxWidth: 320 }}
                              onClick={() => openDetail(item)}
                              title="Tıklayarak tüm detayları görüntüle"
                            >
                              <span className="small text-break d-inline-block" style={{ lineHeight: 1.3 }}>
                                {taleplerOzet(item.talepler)}
                              </span>
                            </button>
                          </td>
                          <td>
                            <span
                              className={`badge bg-${item.durum === 'Aktif' ? 'success' : 'secondary'}-subtle text-${item.durum === 'Aktif' ? 'success' : 'secondary'}`}
                            >
                              {item.durum || '—'}
                            </span>
                          </td>
                          <td>{new Date(item.createdAt).toLocaleDateString('tr-TR')}</td>
                          <td>
                            <div className="d-flex gap-2">
                              <Button variant="light" size="sm" as={Link} href={`/customers/details?id=${item.id}`} title="Detay sayfası">
                                <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                              </Button>
                              <Button variant="soft-primary" size="sm" as={Link} href={`/customers/add?edit=${item.id}`}>
                                <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                              </Button>
                              <Button variant="soft-danger" size="sm" onClick={() => handleDelete(item.id, item.adSoyad)}>
                                <IconifyIcon icon="solar:trash-bin-minimalistic-2-broken" className="align-middle fs-18" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardBody>
            {filteredCustomerData.length > 0 && (
              <CardFooter>
                <nav aria-label="Sayfa">
                  <ul className="pagination justify-content-end mb-0">
                    <li className="page-item disabled">
                      <span className="page-link">Önceki</span>
                    </li>
                    <li className="page-item active">
                      <span className="page-link">1</span>
                    </li>
                    <li className="page-item">
                      <span className="page-link">Sonraki</span>
                    </li>
                  </ul>
                </nav>
              </CardFooter>
            )}
          </Card>
        </Col>
      </Row>

      <CustomerDetailModal
        customer={detailCustomer}
        show={showModal}
        onHide={() => setShowModal(false)}
      />
    </>
  )
}
