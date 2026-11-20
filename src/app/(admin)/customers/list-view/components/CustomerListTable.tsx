'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useRouter } from 'next/navigation'
import {
  Button,
  ButtonGroup,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
  Col,
  Dropdown,
  DropdownHeader,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Row,
} from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { parseVcfContent, type ParsedVcfEntry, type VcfImportPreview } from '@/lib/vcard-import'
import VcfImportModal from './VcfImportModal'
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
  roles?: string[]
  _count?: { ownedProperties: number; propertyOffers: number }
  createdAt: Date
  updatedAt: Date
}

/** Owners live in the customer list; this decides the "Mal sahibi" badge. */
function ownerInfo(item: CustomerRow) {
  const listings = item._count?.ownedProperties ?? 0
  const offers = item._count?.propertyOffers ?? 0
  const isOwner = (item.roles ?? []).includes('OWNER') || item.tip === 'Malik' || listings > 0 || offers > 0
  const detail = [listings ? `${listings} ilan` : '', offers ? `${offers} sunulan mülk` : ''].filter(Boolean).join(', ')
  return { isOwner, detail }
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

type PaginationInfo = {
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

function buildPageHref(searchParams: URLSearchParams, page: number): string {
  const next = new URLSearchParams(searchParams.toString())
  if (page <= 1) next.delete('page')
  else next.set('page', String(page))
  const qs = next.toString()
  return qs ? `/customers/list-view?${qs}` : '/customers/list-view'
}

/** Sayfa numarası penceresi: 1 … 4 5 [6] 7 8 … 80 */
function visiblePageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)

  const pages = new Set<number>()
  pages.add(1)
  pages.add(total)
  for (let p = current - 2; p <= current + 2; p++) {
    if (p >= 1 && p <= total) pages.add(p)
  }
  const sorted = [...pages].sort((a, b) => a - b)
  const result: (number | 'ellipsis')[] = []
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('ellipsis')
    result.push(sorted[i])
  }
  return result
}

export default function CustomerListTable({
  customerData,
  pagination,
}: {
  customerData: CustomerRow[]
  pagination: PaginationInfo
}) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const printHref = `/customers/list-view/print?${searchParams.toString()}`
  const exportQuery = useMemo(() => {
    const next = new URLSearchParams(searchParams.toString())
    next.delete('page')
    next.delete('pageSize')
    return next.toString()
  }, [searchParams])
  const xlsxExportHref = `/api/customers/export?format=xlsx${exportQuery ? `&${exportQuery}` : ''}`
  const vcfExportHref = `/api/customers/export?format=vcf${exportQuery ? `&${exportQuery}` : ''}`
  const [exporting, setExporting] = useState<'xlsx' | 'vcf' | number | null>(null)
  const [searchPending, startSearchTransition] = useTransition()
  const activeQuery = searchParams.get('q') ?? ''
  const vcfInputRef = useRef<HTMLInputElement>(null)
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [importFileName, setImportFileName] = useState('')
  const [importContacts, setImportContacts] = useState<ParsedVcfEntry[]>([])
  const [importPreview, setImportPreview] = useState<VcfImportPreview | null>(null)
  const [importPreviewLoading, setImportPreviewLoading] = useState(false)
  const [importPreviewError, setImportPreviewError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{
    created: number
    skippedExisting: number
    skippedInFile: number
    skippedDuplicates: number
    invalid: number
    duplicateDetails: string[]
    errors: string[]
  } | null>(null)

  const { page, pageSize, totalCount, totalPages } = pagination
  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1
  const rangeEnd = Math.min(page * pageSize, totalCount)
  const pageItems = visiblePageNumbers(page, totalPages)

  const filteredCustomerData = customerData
  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const query = String(new FormData(event.currentTarget).get('q') ?? '').trim()
    const next = new URLSearchParams(searchParams.toString())
    if (query) next.set('q', query)
    else next.delete('q')
    next.delete('page')
    startSearchTransition(() => router.push(`/customers/list-view?${next.toString()}`, { scroll: false }))
  }

  const openDetail = (c: CustomerRow) => {
    router.push(`/customers/details?id=${c.id}`)
  }

  const resetImportState = () => {
    setImportFileName('')
    setImportContacts([])
    setImportPreview(null)
    setImportPreviewLoading(false)
    setImportPreviewError(null)
    setImporting(false)
    setImportResult(null)
  }

  const closeImportModal = () => {
    const hadImport = importResult?.created
    setImportModalOpen(false)
    resetImportState()
    if (hadImport) router.refresh()
  }

  const loadImportPreview = async (contacts: ParsedVcfEntry[]) => {
    setImportPreviewLoading(true)
    setImportPreviewError(null)
    try {
      const res = await fetch('/api/customers/import-vcf/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contacts }),
      })
      const data = (await res.json().catch(() => ({}))) as VcfImportPreview & { error?: string }
      if (!res.ok) {
        setImportPreviewError(data.error || 'Önizleme oluşturulamadı.')
        return
      }
      setImportPreview(data)
    } catch {
      setImportPreviewError('Bağlantı hatası oluştu.')
    } finally {
      setImportPreviewLoading(false)
    }
  }

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    e.target.value = ''
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.vcf')) {
      alert('Lütfen .vcf uzantılı bir dosya seçin.')
      return
    }

    resetImportState()
    setImportFileName(file.name)
    setImportModalOpen(true)

    try {
      const content = await file.text()
      const contacts = parseVcfContent(content)
      if (contacts.length === 0) {
        setImportPreviewError('Dosyada okunabilir kişi bulunamadı.')
        return
      }
      setImportContacts(contacts)
      await loadImportPreview(contacts)
    } catch {
      setImportPreviewError('Dosya okunamadı veya format desteklenmiyor.')
    }
  }

  const handleConfirmImport = async (skipDuplicates: boolean) => {
    if (!importContacts.length) return
    setImporting(true)
    try {
      const res = await fetch('/api/customers/import-vcf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contacts: importContacts,
          confirmed: true,
          skipDuplicates,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        created?: number
        skippedExisting?: number
        skippedInFile?: number
        skippedDuplicates?: number
        invalid?: number
        duplicateDetails?: string[]
        errors?: string[]
        error?: string
      }
      if (!res.ok) {
        setImportPreviewError(data.error || 'İçe aktarma başarısız.')
        return
      }
      setImportResult({
        created: data.created ?? 0,
        skippedExisting: data.skippedExisting ?? 0,
        skippedInFile: data.skippedInFile ?? 0,
        skippedDuplicates: data.skippedDuplicates ?? 0,
        invalid: data.invalid ?? 0,
        duplicateDetails: data.duplicateDetails ?? [],
        errors: data.errors ?? [],
      })
    } catch {
      setImportPreviewError('Bağlantı hatası oluştu.')
    } finally {
      setImporting(false)
    }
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

  const BATCH_EXPORT_SIZES = [10, 20, 50] as const

  const batchFileCount = (size: number) => (totalCount === 0 ? 0 : Math.ceil(totalCount / size))

  const downloadExport = async (format: 'xlsx' | 'vcf') => {
    if (totalCount === 0) {
      alert('Dışa aktarılacak müşteri yok.')
      return
    }
    setExporting(format)
    try {
      const href = format === 'xlsx' ? xlsxExportHref : vcfExportHref
      const res = await fetch(href)
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(err.error || 'Dışa aktarma başarısız')
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      const fallback = format === 'xlsx' ? 'musteriler.xlsx' : 'musteriler-rehber.vcf'
      const filename = match ? decodeURIComponent(match[1]) : fallback
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Dışa aktarma hatası')
    } finally {
      setExporting(null)
    }
  }

  const downloadBatchExport = async (batchSize: number) => {
    if (totalCount === 0) {
      alert('Dışa aktarılacak müşteri yok.')
      return
    }
    setExporting(batchSize)
    try {
      const qs = exportQuery ? `&${exportQuery}` : ''
      const href = `/api/customers/export?format=xlsx&batchSize=${batchSize}${qs}`
      const res = await fetch(href)
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(err.error || 'Dışa aktarma başarısız')
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="([^"]+)"/)
      const fileCount = batchFileCount(batchSize)
      const fallback = `musteriler-${totalCount}-${fileCount}x${batchSize}.zip`
      const filename = match ? decodeURIComponent(match[1]) : fallback
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Dışa aktarma hatası')
    } finally {
      setExporting(null)
    }
  }

  return (
    <>
      <PageTitle subName="Müşteriler" title="Müşteri Listesi" />
      <Row>
        <Col xl={12}>
          <Card>
            <CardHeader className="border-bottom">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <CardTitle as="h4" className="mb-0">Tüm Müşteriler</CardTitle>
                <div className="small text-muted mt-1">
                  {totalCount === 0
                    ? '0 kayıt'
                    : `${rangeStart}–${rangeEnd} / ${totalCount.toLocaleString('tr-TR')} kayıt · Sayfa ${page}/${totalPages}`}
                </div>
              </div>
              <form key={activeQuery} onSubmit={submitSearch} className="flex-grow-1" style={{ maxWidth: 520 }}>
                <div className="input-group input-group-sm">
                  <span className="input-group-text">
                    <IconifyIcon icon="ri:search-line" />
                  </span>
                  <input
                    type="text"
                    className="form-control"
                    name="q"
                    aria-label="Müşteri ve talep ara"
                    placeholder="İsim, telefon veya talep: “Hocacihan daire isteyen”"
                    title="İsim, telefon veya talep yazıp Enter’a basın. Daire/ev, Konut taleplerinde aranır."
                    defaultValue={activeQuery}
                    maxLength={300}
                  />
                  <Button type="submit" size="sm" disabled={searchPending}>{searchPending ? 'Aranıyor…' : 'Ara'}</Button>
                </div>
              </form>
              </div>
              <div className="d-flex gap-2 align-items-center flex-wrap justify-content-end mt-3">
                <Link className="btn btn-primary btn-sm" href="/customers/add">
                  Yeni Müşteri
                </Link>
                <Dropdown as={ButtonGroup} className="d-inline-flex">
                  <Button
                    variant="outline-success"
                    size="sm"
                    disabled={exporting !== null || totalCount === 0}
                    onClick={() => downloadExport('xlsx')}
                    title="Tüm müşteriler tek Excel dosyasında"
                  >
                    <IconifyIcon icon="solar:export-bold" className="me-1" />
                    {exporting === 'xlsx' ? 'Hazırlanıyor…' : 'Excel'}
                  </Button>
                  <DropdownToggle
                    split
                    variant="outline-success"
                    size="sm"
                    disabled={exporting !== null || totalCount === 0}
                    id="excel-batch-export"
                  />
                  <DropdownMenu align="end">
                    <DropdownHeader className="small">Parçalı Excel (ZIP)</DropdownHeader>
                    {BATCH_EXPORT_SIZES.map((size) => {
                      const files = batchFileCount(size)
                      return (
                        <DropdownItem
                          key={size}
                          disabled={exporting !== null}
                          onClick={() => downloadBatchExport(size)}
                        >
                          {exporting === size
                            ? `Hazırlanıyor… (${size}'li)`
                            : `${size}'li dosyalar · ${files} dosya`}
                        </DropdownItem>
                      )
                    })}
                  </DropdownMenu>
                </Dropdown>
                <Button
                  variant="outline-info"
                  size="sm"
                  disabled={exporting !== null || totalCount === 0}
                  onClick={() => downloadExport('vcf')}
                  title="Telefon rehberi (VCF) — isim, telefon, şirket"
                >
                  <IconifyIcon icon="solar:smartphone-2-bold" className="me-1" />
                  {exporting === 'vcf' ? 'Hazırlanıyor…' : 'Rehber (VCF)'}
                </Button>
                <Link className="btn btn-outline-primary btn-sm"
                  href={printHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <IconifyIcon icon="solar:printer-minimalistic-bold" className="me-1" />
                  Yazdır
                </Link>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  onClick={() => vcfInputRef.current?.click()}
                >
                  <IconifyIcon icon="solar:upload-minimalistic-bold" className="me-1" />
                  Rehberden İçe Aktar
                </Button>
                <input
                  ref={vcfInputRef}
                  type="file"
                  accept=".vcf,text/vcard,text/x-vcard"
                  className="d-none"
                  onChange={handleImportFileChange}
                />
              </div>
            </CardHeader>
            <CardBody className="p-0">
              <div className="table-responsive">
                <table className="table align-middle text-nowrap table-hover table-centered mb-0">
                  <thead className="bg-light-subtle">
                    <tr>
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
                        <td colSpan={7} className="text-center text-muted py-5">
                          {!searchParams.toString() && customerData.length === 0 ? (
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
                            <div className="d-flex align-items-center gap-2">
                              <div className="avatar-sm bg-primary-subtle rounded-circle d-flex align-items-center justify-content-center">
                                <span className="text-primary fw-semibold">{(item.adSoyad || '?')[0]}</span>
                              </div>
                              <div>
                                <Link href={`/customers/details?id=${item.id}`} className="text-dark fw-medium fs-15">
                                  {item.adSoyad}
                                </Link>
                                {(() => {
                                  const owner = ownerInfo(item)
                                  return owner.isOwner ? (
                                    <span
                                      className="badge bg-warning-subtle text-warning ms-2 align-middle"
                                      title={owner.detail ? `Mal sahibi: ${owner.detail}` : 'Mal sahibi'}
                                    >
                                      <IconifyIcon icon="ri:key-2-line" className="me-1" />
                                      Mal sahibi
                                    </span>
                                  ) : null
                                })()}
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
                              <Link className="btn btn-light btn-sm" href={`/customers/details?id=${item.id}`} title="Detay sayfası">
                                <IconifyIcon icon="solar:eye-broken" className="align-middle fs-18" />
                              </Link>
                              <Link className="btn btn-soft-primary btn-sm" href={`/customers/details?id=${item.id}&section=edit`}>
                                <IconifyIcon icon="solar:pen-2-broken" className="align-middle fs-18" />
                              </Link>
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
            {totalCount > 0 && (
              <CardFooter className="d-flex flex-wrap gap-2 justify-content-between align-items-center">
                <div className="small text-muted">
                  Sayfa başına {pageSize} kayıt
                </div>
                <nav aria-label="Sayfa">
                  <ul className="pagination justify-content-end mb-0 flex-wrap">
                    <li className={`page-item ${page <= 1 ? 'disabled' : ''}`}>
                      {page <= 1 ? (
                        <span className="page-link">Önceki</span>
                      ) : (
                        <Link className="page-link" href={buildPageHref(searchParams, page - 1)} scroll={false}>
                          Önceki
                        </Link>
                      )}
                    </li>
                    {pageItems.map((item, idx) =>
                      item === 'ellipsis' ? (
                        <li key={`e-${idx}`} className="page-item disabled">
                          <span className="page-link">…</span>
                        </li>
                      ) : (
                        <li key={item} className={`page-item ${item === page ? 'active' : ''}`}>
                          {item === page ? (
                            <span className="page-link">{item}</span>
                          ) : (
                            <Link className="page-link" href={buildPageHref(searchParams, item)} scroll={false}>
                              {item}
                            </Link>
                          )}
                        </li>
                      )
                    )}
                    <li className={`page-item ${page >= totalPages ? 'disabled' : ''}`}>
                      {page >= totalPages ? (
                        <span className="page-link">Sonraki</span>
                      ) : (
                        <Link className="page-link" href={buildPageHref(searchParams, page + 1)} scroll={false}>
                          Sonraki
                        </Link>
                      )}
                    </li>
                  </ul>
                </nav>
              </CardFooter>
            )}
          </Card>
        </Col>
      </Row>



      <VcfImportModal
        show={importModalOpen}
        onHide={closeImportModal}
        fileName={importFileName}
        contacts={importContacts}
        preview={importPreview}
        previewLoading={importPreviewLoading}
        previewError={importPreviewError}
        onConfirm={handleConfirmImport}
        importing={importing}
        importResult={importResult}
      />
    </>
  )
}
