'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, Form, Table } from 'react-bootstrap'
import PropertyResultsMap, { type MapPoint } from '@/app/(admin)/property/components/PropertyResultsMap'

// "Aradığı mülkler": every active request of the visible customers, searchable, as a list or on a map.

type Demand = {
  customerId: string
  customerName: string
  customerPhone: string
  talepId: string
  islemTipi: string
  kategori: string
  place: string
  butceMin: string
  butceMax: string
  paraBirimi: string
  odaMin: string
  minM2: string
  maxM2: string
  aciliyet: string
  note: string
  latitude: number | null
  longitude: number | null
  customerOffers?: Array<{ id: string; title: string; transactionType: string; price: number | null; currency: string; convertedPropertyId: string | null; takas: boolean }>
  matchCount?: number
  topMatches?: Array<{ id: string; title: string; score: number }>
}

const CATEGORY_LABELS: Record<string, string> = { Ticari: 'İş Yeri', Arsa: 'Arsa / Tarla', Turistik: 'Turistik Tesis', Devremulk: 'Devremülk' }
const categoryLabel = (value: string) => CATEGORY_LABELS[value] || value
const currencySign = (code: string) => (code === 'TRY' || !code ? '₺' : code)
const span = (min: string, max: string, unit: string) => (min && max ? `${min} – ${max} ${unit}` : min ? `en az ${min} ${unit}` : max ? `en çok ${max} ${unit}` : '—')
const need = (d: Demand) => [d.islemTipi, categoryLabel(d.kategori)].filter(Boolean).join(' ') || 'Talep'

export default function CustomerDemands() {
  const [items, setItems] = useState<Demand[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(30)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState('')
  const [category, setCategory] = useState('')
  const [view, setView] = useState<'list' | 'map' | 'cards'>('list')
  const [points, setPoints] = useState<MapPoint[]>([])
  const [mapNote, setMapNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const p = new URLSearchParams({ q: search, islemTipi: kind, kategori: category, page: String(page), ...(view === 'map' ? { map: '1' } : {}) })
    setLoading(true)
    fetch(`/api/crm/customer-demands?${p}`, { cache: 'no-store', signal: controller.signal })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(d.error || 'Talepler yüklenemedi')
        return d
      })
      .then((d) => {
        setError('')
        setTotal(d.total)
        if (view === 'map') {
          setPoints((d.points as Demand[]).map((x) => ({ id: `${x.customerId}-${x.talepId}`, title: `${x.customerName}: ${need(x)}`, latitude: x.latitude, longitude: x.longitude, href: `/customers/details?id=${x.customerId}` })))
          setMapNote(d.total > d.located ? `${d.total - d.located} talebin haritada konumu işaretlenmemiş; onlar yalnızca listede görünür.` : '')
        } else {
          setItems(d.items)
          setPageSize(d.pageSize)
        }
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [search, kind, category, page, view])

  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <Card>
      <Card.Body>
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
          <div>
            <h2 className="h4 mb-1">Müşterilerin aradığı mülkler</h2>
            <p className="text-muted mb-0">Aktif talepler: kim, nerede, hangi bütçeyle ne arıyor. {total.toLocaleString('tr-TR')} talep.</p>
          </div>
          <div className="btn-group" role="group" aria-label="Görünüm">
            <Button variant={view === 'list' ? 'primary' : 'outline-primary'} onClick={() => setView('list')}>
              Liste
            </Button>
            <Button variant={view === 'map' ? 'primary' : 'outline-primary'} onClick={() => setView('map')}>
              Harita
            </Button>
            <Button variant={view === 'cards' ? 'primary' : 'outline-primary'} onClick={() => setView('cards')}>
              Kutu
            </Button>
          </div>
        </div>
        <Form
          className="row g-2 align-items-end mb-3"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setSearch(query.trim())
          }}>
          <Form.Group className="col-lg-5 col-md-12" controlId="demand-search">
            <Form.Label>Ara</Form.Label>
            <Form.Control value={query} placeholder="Müşteri adı, il, ilçe, mahalle veya not" onChange={(e) => setQuery(e.target.value)} />
          </Form.Group>
          <Form.Group className="col-lg-2 col-md-4 col-6" controlId="demand-kind">
            <Form.Label>İşlem</Form.Label>
            <Form.Select
              value={kind}
              onChange={(e) => {
                setPage(1)
                setKind(e.target.value)
              }}>
              <option value="">Tümü</option>
              <option value="Satılık">Satılık</option>
              <option value="Kiralık">Kiralık</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="col-lg-3 col-md-4 col-6" controlId="demand-category">
            <Form.Label>Kategori</Form.Label>
            <Form.Select
              value={category}
              onChange={(e) => {
                setPage(1)
                setCategory(e.target.value)
              }}>
              <option value="">Tümü</option>
              <option value="Konut">Konut</option>
              <option value="Ticari">İş Yeri</option>
              <option value="Arsa">Arsa / Tarla</option>
              <option value="Turistik">Turistik Tesis</option>
              <option value="Devremulk">Devremülk</option>
            </Form.Select>
          </Form.Group>
          <div className="col-lg-2 col-md-4 d-grid">
            <Button type="submit">Ara</Button>
          </div>
        </Form>

        {error && <Alert variant="danger">{error}</Alert>}
        {view === 'map' ? (
          <>
            <PropertyResultsMap points={points} height={480} />
            {mapNote && <p className="small text-muted mt-2 mb-0">{mapNote}</p>}
          </>
        ) : loading ? (
          <p role="status">Talepler yükleniyor…</p>
        ) : !items.length ? (
          <div className="text-center py-5">
            <h3 className="h5">{search || kind || category ? 'Bu aramaya uyan talep yok' : 'Henüz kayıtlı aktif talep yok'}</h3>
            <p className="text-muted mb-0">Talepler müşteri kartındaki “Talepler” bölümünden eklenir.</p>
          </div>
        ) : view === 'cards' ? (
          <div className="row g-3">
            {items.map((d) => (
              <div key={`${d.customerId}-${d.talepId}`} className="col-md-6 col-xl-4">
                <article className="border rounded h-100 d-flex flex-column p-3 bg-body">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <Badge bg="primary-subtle" text="primary">
                      {need(d)}
                    </Badge>
                    {d.aciliyet && d.aciliyet !== 'Normal' && d.aciliyet !== 'normal' && (
                      <Badge bg="warning" text="dark">
                        {d.aciliyet}
                      </Badge>
                    )}
                  </div>
                  <Link href={`/customers/details?id=${d.customerId}`} className="fw-semibold text-dark text-truncate">
                    {d.customerName}
                  </Link>
                  {d.customerPhone && <div className="small text-muted">{d.customerPhone}</div>}
                  <div className="small mt-2 text-truncate" title={d.place}>
                    📍 {d.place || 'Bölge belirtilmemiş'}
                  </div>
                  <div className="d-flex justify-content-between small mt-1">
                    <span className="fw-semibold">{span(d.butceMin, d.butceMax, currencySign(d.paraBirimi))}</span>
                    <span className="text-muted">
                      {[d.odaMin ? `${d.odaMin}+ oda` : '', d.minM2 || d.maxM2 ? span(d.minM2, d.maxM2, 'm²') : ''].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  {d.note && <p className="small text-muted mt-2 mb-0 text-truncate" title={d.note}>{d.note}</p>}
                  {!!d.customerOffers?.length && (
                    <div className="border border-warning-subtle bg-warning-subtle rounded p-2 small mt-2">
                      <div className="fw-semibold">{d.customerOffers.some((o) => o.takas) ? 'Takas: karşılığında veriyor' : 'Ayrıca satıyor'}</div>
                      {d.customerOffers.slice(0, 2).map((o) => (
                        <div key={o.id} className="text-truncate">
                          <Link href={o.convertedPropertyId ? `/property/details/${o.convertedPropertyId}` : '/panel/crm/sunulan-mulkler'}>{o.title}</Link>
                          {o.price != null && <span className="text-muted"> · {o.price.toLocaleString('tr-TR')} {currencySign(o.currency)}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="mt-auto pt-3 d-flex justify-content-between align-items-center gap-2">
                    {d.matchCount ? (
                      <details className="small">
                        <summary className="fw-semibold text-success" style={{ cursor: 'pointer' }}>
                          {d.matchCount} ilan uyuyor
                        </summary>
                        <ul className="list-unstyled mb-0 mt-1">
                          {(d.topMatches ?? []).map((m) => (
                            <li key={m.id}>
                              <Link href={`/property/details/${m.id}`} target="_blank">
                                {m.title}
                              </Link>{' '}
                              <span className="text-muted">%{m.score}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      <span className="small text-muted">Uyan ilan yok</span>
                    )}
                    <Link href={`/customers/details?id=${d.customerId}`} className="btn btn-sm btn-outline-primary text-nowrap">
                      Müşteriyi aç
                    </Link>
                  </div>
                </article>
              </div>
            ))}
          </div>
        ) : (
          <div className="table-responsive">
            <Table hover className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Müşteri</th>
                  <th>Ne arıyor</th>
                  <th>Bölge</th>
                  <th>Bütçe</th>
                  <th>Oda</th>
                  <th>m²</th>
                  <th>Not</th>
                  <th>Sattığı mülk</th>
                  <th>Uyan ilanlar</th>
                  <th className="text-end">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {items.map((d) => (
                  <tr key={`${d.customerId}-${d.talepId}`}>
                    <td>
                      <Link href={`/customers/details?id=${d.customerId}`} className="fw-medium text-dark">
                        {d.customerName}
                      </Link>
                      {d.customerPhone && <div className="small text-muted text-nowrap">{d.customerPhone}</div>}
                    </td>
                    <td className="text-nowrap">
                      {need(d)}
                      {d.aciliyet && d.aciliyet !== 'Normal' && (
                        <Badge bg="warning" text="dark" className="ms-2">
                          {d.aciliyet}
                        </Badge>
                      )}
                    </td>
                    <td>{d.place || '—'}</td>
                    <td className="text-nowrap">{span(d.butceMin, d.butceMax, currencySign(d.paraBirimi))}</td>
                    <td className="text-nowrap">{d.odaMin ? `${d.odaMin}+` : '—'}</td>
                    <td className="text-nowrap">{span(d.minM2, d.maxM2, 'm²')}</td>
                    <td className="small text-muted" style={{ maxWidth: 260 }}>
                      {d.note || '—'}
                    </td>
                    <td style={{ minWidth: 180 }}>
                      {!d.customerOffers?.length ? (
                        <span className="small text-muted">—</span>
                      ) : (
                        <ul className="list-unstyled small mb-0">
                          {d.customerOffers.slice(0, 3).map((o) => (
                            <li key={o.id} className="mb-1">
                              <Link href={o.convertedPropertyId ? `/property/details/${o.convertedPropertyId}` : '/panel/crm/sunulan-mulkler'}>{o.title}</Link>
                              <div className="text-muted">
                                {o.transactionType === 'RENT' ? 'Kiralık' : 'Satılık'}
                                {o.price != null && ` · ${o.price.toLocaleString('tr-TR')} ${currencySign(o.currency)}`}
                                {o.takas && (
                                  <Badge bg="warning" text="dark" className="ms-1">
                                    takas
                                  </Badge>
                                )}
                              </div>
                            </li>
                          ))}
                          {d.customerOffers.length > 3 && <li className="text-muted">+{d.customerOffers.length - 3} mülk daha</li>}
                        </ul>
                      )}
                    </td>
                    <td style={{ minWidth: 170 }}>
                      {!d.matchCount ? (
                        <span className="small text-muted">Uyan ilan yok</span>
                      ) : (
                        <details>
                          <summary className="fw-semibold text-success" style={{ cursor: 'pointer' }}>
                            {d.matchCount} ilan uyuyor
                          </summary>
                          <ul className="list-unstyled small mb-0 mt-1">
                            {(d.topMatches ?? []).map((m) => (
                              <li key={m.id} className="mb-1">
                                <Link href={`/property/details/${m.id}`} target="_blank">
                                  {m.title}
                                </Link>
                                <Badge bg={m.score >= 80 ? 'success' : 'warning'} text={m.score >= 80 ? undefined : 'dark'} className="ms-1">
                                  %{m.score}
                                </Badge>
                              </li>
                            ))}
                            {d.matchCount > (d.topMatches?.length ?? 0) && (
                              <li>
                                <Link href="/panel/crm/akilli-eslesme">+{d.matchCount - (d.topMatches?.length ?? 0)} ilan daha</Link>
                              </li>
                            )}
                          </ul>
                        </details>
                      )}
                    </td>
                    <td className="text-end text-nowrap">
                      <Link href={`/customers/details?id=${d.customerId}`} className="btn btn-sm btn-outline-primary">
                        Müşteriyi aç
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
        {view !== 'map' && pages > 1 && (
          <div className="d-flex justify-content-between align-items-center mt-3">
            <Button variant="outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Önceki
            </Button>
            <span>
              Sayfa {page} / {pages}
            </span>
            <Button variant="outline-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Sonraki
            </Button>
          </div>
        )}
      </Card.Body>
    </Card>
  )
}
