'use client'

import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button, Card, CardBody, Col, Collapse, Form, Row } from 'react-bootstrap'
import { CITY_DISTRICTS, TURKEY_CITIES } from '../../../customers/add/data/cities'
import { FACADES, FILTER_FEATURES, HEATING_TYPES, LISTING_KINDS, PROPERTY_CATEGORIES, ROOM_OPTIONS } from '@/lib/property-taxonomy'
import { PROPERTY_SORTS } from '@/lib/property-list-where'

const FIELDS = [
  'q', 'kind', 'category', 'type', 'city', 'district', 'neighborhood', 'minPrice', 'maxPrice', 'currency',
  'minM2', 'maxM2', 'rooms', 'maxAge', 'minFloor', 'maxFloor', 'facade', 'heating', 'sort',
] as const
type Field = (typeof FIELDS)[number]
const ADVANCED: Field[] = ['neighborhood', 'currency', 'minM2', 'maxM2', 'rooms', 'maxAge', 'minFloor', 'maxFloor', 'facade', 'heating']

const thousands = (raw: string) => {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits).toLocaleString('tr-TR') : ''
}

/** Listing search form for the table and photo views; filters live in the URL so they can be shared. */
const PropertiesFilter = ({ basePath = '/property/grid' }: { basePath?: string }) => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [pending, startTransition] = useTransition()

  const fromUrl = () => {
    const legacy = (searchParams.get('filter') || '').toLowerCase()
    const values = Object.fromEntries(FIELDS.map((f) => [f, searchParams.get(f) || ''])) as Record<Field, string>
    if (!values.kind && legacy === 'sale') values.kind = 'Satilik'
    if (!values.kind && legacy === 'rent') values.kind = 'Kiralik'
    values.minPrice = thousands(values.minPrice)
    values.maxPrice = thousands(values.maxPrice)
    return {
      values,
      features: (searchParams.get('features') || '').split(',').filter(Boolean),
      archive: legacy === 'sold' || searchParams.get('archive') === '1',
    }
  }
  const [state, setState] = useState(fromUrl)
  const urlKey = searchParams.toString()
  // Back/forward and the quick links change the URL; the form follows it.
  useEffect(() => setState(fromUrl()), [urlKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const { values, features, archive } = state
  const set = (field: Field, value: string) => setState((s) => ({ ...s, values: { ...s.values, [field]: value } }))
  const hasAdvanced = ADVANCED.some((f) => values[f]) || features.length > 0 || archive
  const [open, setOpen] = useState(hasAdvanced)

  const typeOptions = useMemo(
    () => (values.category ? (PROPERTY_CATEGORIES.find((c) => c.key === values.category)?.types ?? []) : PROPERTY_CATEGORIES.flatMap((c) => c.types)),
    [values.category],
  )
  const districts = values.city ? (CITY_DISTRICTS[values.city] ?? []) : []
  const activeCount = FIELDS.filter((f) => f !== 'sort' && values[f]).length + features.length + (archive ? 1 : 0)

  const apply = (e?: React.FormEvent) => {
    e?.preventDefault()
    const params = new URLSearchParams()
    for (const f of FIELDS) {
      const v = f === 'minPrice' || f === 'maxPrice' ? values[f].replace(/\D/g, '') : values[f].trim()
      if (v) params.set(f, v)
    }
    if (features.length) params.set('features', features.join(','))
    if (archive) params.set('archive', '1')
    const view = searchParams.get('view')
    if (view) params.set('view', view)
    startTransition(() => router.push(`${basePath}${params.toString() ? `?${params}` : ''}`))
  }
  const clear = () => startTransition(() => router.push(basePath))

  return (
    <Col xs={12}>
      <Card className="mb-3">
        <CardBody className="py-3">
          <Form onSubmit={apply}>
            <Row className="g-2 align-items-end">
              <Col xl={3} md={6}>
                <Form.Label className="small text-muted mb-1">Ara</Form.Label>
                <Form.Control size="sm" placeholder="Başlık, adres, mülk sahibi veya ilan no" value={values.q} onChange={(e) => set('q', e.target.value)} />
              </Col>
              <Col xl={2} md={3} xs={6}>
                <Form.Label className="small text-muted mb-1">İlan türü</Form.Label>
                <Form.Select size="sm" value={values.kind} onChange={(e) => set('kind', e.target.value)}>
                  <option value="">Tümü</option>
                  {LISTING_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={2} md={3} xs={6}>
                <Form.Label className="small text-muted mb-1">Kategori</Form.Label>
                <Form.Select size="sm" value={values.category} onChange={(e) => setState((s) => ({ ...s, values: { ...s.values, category: e.target.value, type: '' } }))}>
                  <option value="">Tümü</option>
                  {PROPERTY_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={2} md={4} xs={6}>
                <Form.Label className="small text-muted mb-1">Tür</Form.Label>
                <Form.Select size="sm" value={values.type} onChange={(e) => set('type', e.target.value)}>
                  <option value="">Tümü</option>
                  {typeOptions.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={3} md={4} xs={6}>
                <Form.Label className="small text-muted mb-1">Fiyat (en az – en çok)</Form.Label>
                <div className="d-flex gap-1">
                  <Form.Control size="sm" inputMode="numeric" placeholder="En az" value={values.minPrice} onChange={(e) => set('minPrice', thousands(e.target.value))} />
                  <Form.Control size="sm" inputMode="numeric" placeholder="En çok" value={values.maxPrice} onChange={(e) => set('maxPrice', thousands(e.target.value))} />
                </div>
              </Col>
              <Col xl={2} md={4} xs={6}>
                <Form.Label className="small text-muted mb-1">İl</Form.Label>
                <Form.Select size="sm" value={values.city} onChange={(e) => setState((s) => ({ ...s, values: { ...s.values, city: e.target.value, district: '' } }))}>
                  <option value="">Tüm iller</option>
                  {TURKEY_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={2} md={4} xs={6}>
                <Form.Label className="small text-muted mb-1">İlçe</Form.Label>
                <Form.Select size="sm" value={values.district} disabled={!values.city} onChange={(e) => set('district', e.target.value)}>
                  <option value="">{values.city ? 'Tüm ilçeler' : 'Önce il seçin'}</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={2} md={4} xs={6}>
                <Form.Label className="small text-muted mb-1">Sıralama</Form.Label>
                <Form.Select size="sm" value={values.sort} onChange={(e) => set('sort', e.target.value)}>
                  {PROPERTY_SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col xl={6} md={12} className="d-flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={pending}>
                  {pending ? 'Aranıyor…' : 'Filtrele'}
                </Button>
                <Button type="button" size="sm" variant="outline-secondary" onClick={clear} disabled={!activeCount}>
                  Temizle{activeCount ? ` (${activeCount})` : ''}
                </Button>
                <Button type="button" size="sm" variant="link" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
                  {open ? 'Daha az filtre' : 'Daha fazla filtre'}
                </Button>
              </Col>
            </Row>

            <Collapse in={open}>
              <div>
                <Row className="g-2 align-items-end mt-1 pt-2 border-top">
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Mahalle</Form.Label>
                    <Form.Control size="sm" value={values.neighborhood} onChange={(e) => set('neighborhood', e.target.value)} />
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Oda + Salon</Form.Label>
                    <Form.Select size="sm" value={values.rooms} onChange={(e) => set('rooms', e.target.value)}>
                      <option value="">Tümü</option>
                      {ROOM_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">m² (en az – en çok)</Form.Label>
                    <div className="d-flex gap-1">
                      <Form.Control size="sm" inputMode="numeric" value={values.minM2} onChange={(e) => set('minM2', e.target.value.replace(/\D/g, ''))} />
                      <Form.Control size="sm" inputMode="numeric" value={values.maxM2} onChange={(e) => set('maxM2', e.target.value.replace(/\D/g, ''))} />
                    </div>
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Kat (en az – en çok)</Form.Label>
                    <div className="d-flex gap-1">
                      <Form.Control size="sm" inputMode="numeric" value={values.minFloor} onChange={(e) => set('minFloor', e.target.value.replace(/[^\d-]/g, ''))} />
                      <Form.Control size="sm" inputMode="numeric" value={values.maxFloor} onChange={(e) => set('maxFloor', e.target.value.replace(/[^\d-]/g, ''))} />
                    </div>
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Bina yaşı (en çok)</Form.Label>
                    <Form.Control size="sm" inputMode="numeric" value={values.maxAge} onChange={(e) => set('maxAge', e.target.value.replace(/\D/g, ''))} />
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Para birimi</Form.Label>
                    <Form.Select size="sm" value={values.currency} onChange={(e) => set('currency', e.target.value)}>
                      <option value="">Tümü</option>
                      <option value="TRY">TRY</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </Form.Select>
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Cephe</Form.Label>
                    <Form.Select size="sm" value={values.facade} onChange={(e) => set('facade', e.target.value)}>
                      <option value="">Tümü</option>
                      {FACADES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col xl={2} md={4} xs={6}>
                    <Form.Label className="small text-muted mb-1">Isıtma</Form.Label>
                    <Form.Select size="sm" value={values.heating} onChange={(e) => set('heating', e.target.value)}>
                      <option value="">Tümü</option>
                      {HEATING_TYPES.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col xs={12}>
                    <div className="small text-muted mb-1">Özellikler</div>
                    <div className="d-flex flex-wrap gap-3">
                      {FILTER_FEATURES.map((f) => (
                        <Form.Check
                          key={f.label}
                          type="checkbox"
                          id={`filter-feature-${f.label}`}
                          label={f.label}
                          checked={features.includes(f.label)}
                          onChange={(e) => setState((s) => ({ ...s, features: e.target.checked ? [...s.features, f.label] : s.features.filter((x) => x !== f.label) }))}
                        />
                      ))}
                      <Form.Check
                        type="checkbox"
                        id="filter-archive"
                        label="Satılan / arşivlenen ilanları göster"
                        checked={archive}
                        onChange={(e) => setState((s) => ({ ...s, archive: e.target.checked }))}
                      />
                    </div>
                  </Col>
                </Row>
              </div>
            </Collapse>
          </Form>
        </CardBody>
      </Card>
    </Col>
  )
}

export default PropertiesFilter
