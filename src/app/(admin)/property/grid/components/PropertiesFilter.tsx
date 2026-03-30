'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button, Card, CardBody, CardFooter, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import { CITY_DISTRICTS, TURKEY_CITIES } from '../../../customers/add/data/cities'

const PropertiesFilter = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentFilter = (searchParams.get('filter') || 'all').toLowerCase()
  const currentCity = searchParams.get('city') || ''
  const currentDistrict = searchParams.get('district') || ''
  const currentMinPrice = searchParams.get('minPrice') || ''
  const currentMaxPrice = searchParams.get('maxPrice') || ''
  const [filter, setFilter] = useState<'all' | 'sale' | 'rent' | 'sold'>(
    currentFilter === 'sale' || currentFilter === 'rent' || currentFilter === 'sold' ? currentFilter : 'all'
  )
  const [city, setCity] = useState(currentCity)
  const [district, setDistrict] = useState(currentDistrict)
  const [minPrice, setMinPrice] = useState(currentMinPrice)
  const [maxPrice, setMaxPrice] = useState(currentMaxPrice)

  useEffect(() => {
    const next =
      currentFilter === 'sale' || currentFilter === 'rent' || currentFilter === 'sold' ? currentFilter : 'all'
    setFilter(next)
    setCity(currentCity)
    setDistrict(currentDistrict)
    setMinPrice(currentMinPrice)
    setMaxPrice(currentMaxPrice)
  }, [currentFilter, currentCity, currentDistrict, currentMinPrice, currentMaxPrice])

  const formatPriceInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (!digits) return ''
    return Number(digits).toLocaleString('tr-TR')
  }

  const applyFilter = () => {
    const params = new URLSearchParams(searchParams.toString())
    if (filter === 'all') {
      params.delete('filter')
    } else {
      params.set('filter', filter)
    }
    const cityVal = city.trim()
    const districtVal = district.trim()
    const minVal = minPrice.replace(/\D/g, '')
    const maxVal = maxPrice.replace(/\D/g, '')
    if (cityVal) params.set('city', cityVal)
    else params.delete('city')
    if (districtVal) params.set('district', districtVal)
    else params.delete('district')
    if (minVal) params.set('minPrice', minVal)
    else params.delete('minPrice')
    if (maxVal) params.set('maxPrice', maxVal)
    else params.delete('maxPrice')
    router.push(`/property/grid?${params.toString()}`)
  }

  const activeLabel = useMemo(() => {
    if (filter === 'sale') return 'Satılık'
    if (filter === 'rent') return 'Kiralık'
    if (filter === 'sold') return 'Satıldı (Arşiv)'
    return 'Tümü'
  }, [filter])

  const districtOptions = useMemo(() => {
    if (!city) return []
    return CITY_DISTRICTS[city] ?? []
  }, [city])

  return (
    <Col xl={3} lg={12}>
      <Card>
        <CardHeader className="border-bottom">
          <div>
            <CardTitle as="h4">Filtreler</CardTitle>
            <p className="mb-0">İlan türüne göre filtreleyin</p>
          </div>
        </CardHeader>
        <CardBody className="border-light">
          <h5 className="text-dark fw-medium my-3">İlan türü:</h5>
          <Row className="g-1">
            <Col lg={12}>
              <div className="mb-2">
                <input
                  className="form-check-input"
                  type="radio"
                  name="property-type-filter"
                  id="filter-all"
                  checked={filter === 'all'}
                  onChange={() => setFilter('all')}
                />
                <label className="form-check-label ms-1" htmlFor="filter-all">
                  Tümü
                </label>
              </div>
            </Col>
            <Col lg={12}>
              <div className="mb-2">
                <input
                  className="form-check-input"
                  type="radio"
                  name="property-type-filter"
                  id="filter-rent"
                  checked={filter === 'rent'}
                  onChange={() => setFilter('rent')}
                />
                <label className="form-check-label ms-1" htmlFor="filter-rent">
                  Kiralık
                </label>
              </div>
            </Col>
            <Col lg={12}>
              <div className="mb-2">
                <input
                  className="form-check-input"
                  type="radio"
                  name="property-type-filter"
                  id="filter-sale"
                  checked={filter === 'sale'}
                  onChange={() => setFilter('sale')}
                />
                <label className="form-check-label ms-1" htmlFor="filter-sale">
                  Satılık
                </label>
              </div>
            </Col>
            <Col lg={12}>
              <div className="mb-2">
                <input
                  className="form-check-input"
                  type="radio"
                  name="property-type-filter"
                  id="filter-sold"
                  checked={filter === 'sold'}
                  onChange={() => setFilter('sold')}
                />
                <label className="form-check-label ms-1" htmlFor="filter-sold">
                  Satıldı (Arşiv)
                </label>
              </div>
            </Col>
          </Row>
          <h5 className="text-dark fw-medium my-3">Konum:</h5>
          <Row className="g-2">
            <Col lg={12}>
              <label className="form-label mb-1">İl</label>
              <select
                className="form-select"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value)
                  setDistrict('')
                }}
              >
                <option value="">Tum Iller</option>
                {TURKEY_CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Col>
            <Col lg={12}>
              <label className="form-label mb-1">İlçe</label>
              <select
                className="form-select"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                disabled={!city}
              >
                <option value="">{city ? 'Tum Ilceler' : 'Once il secin'}</option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Col>
          </Row>
          <h5 className="text-dark fw-medium my-3">Fiyat aralığı:</h5>
          <Row className="g-2">
            <Col lg={12}>
              <label className="form-label mb-1">Min fiyat</label>
              <input
                className="form-control"
                placeholder="Örn: 1.000.000"
                inputMode="numeric"
                value={minPrice}
                onChange={(e) => setMinPrice(formatPriceInput(e.target.value))}
              />
            </Col>
            <Col lg={12}>
              <label className="form-label mb-1">Max fiyat</label>
              <input
                className="form-control"
                placeholder="Örn: 5.000.000"
                inputMode="numeric"
                value={maxPrice}
                onChange={(e) => setMaxPrice(formatPriceInput(e.target.value))}
              />
            </Col>
          </Row>
          <div className="small text-muted mt-3">
            Seçili filtre: <strong>{activeLabel}</strong>
          </div>
        </CardBody>
        <CardFooter>
          <Button variant="primary" className="w-100" onClick={applyFilter}>
            Uygula
          </Button>
        </CardFooter>
      </Card>
    </Col>
  )
}

export default PropertiesFilter
