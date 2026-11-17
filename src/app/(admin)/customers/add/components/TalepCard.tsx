'use client'

import { Card, CardBody, CardHeader, CardTitle, Col, Row, Button, Form, InputGroup } from 'react-bootstrap'
import { useMemo, useState, useRef, useEffect } from 'react'
import type { TalepItem, TalepOzellik } from '../types/talep'
import { TURKEY_CITIES, CITY_DISTRICTS } from '../data/cities'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { searchAddress as nominatimSearch, reverseGeocode as nominatimReverse, parseAddressToForm } from '@/lib/nominatim'
import { toast } from 'react-toastify'
import dynamic from 'next/dynamic'

const PropertyMapOSM = dynamic(() => import('@/app/(admin)/property/add/components/PropertyMapOSM'), { ssr: false })

const OZELLIK_LIST: TalepOzellik[] = ['Site içi', 'Akıllı ev', 'Asansör', 'Otopark', 'Güvenlik', 'Havuz', 'Bahçe']

const formatMoneyInput = (value: string) => {
  const digits = value.replace(/\D/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('tr-TR')
}

/** Filled optional fields, so an existing request never hides entered data behind the toggle. */
export function countAdvancedCriteria(t: TalepItem): number {
  const autoSemt = [t.ilce, t.mahalle].filter(Boolean).join(' / ')
  return [
    t.durum !== 'Aktif', t.paraBirimi !== 'TRY', t.minM2, t.maxM2, t.odaMax, t.banyoMin, t.katMin, t.katMax, t.binaYasiMax,
    t.ulke && !/^(türkiye|turkiye|turkey)$/i.test(t.ulke), t.lat != null, t.semtBolge && t.semtBolge !== autoSemt, t.bolgeFiyati,
    t.ozellikler.length > 0, t.manzara && t.manzara !== 'yok', t.aciliyet && t.aciliyet !== 'normal', t.hedefTarih, t.ekCephe,
    t.isitma, t.ozelKriterler,
  ].filter(Boolean).length
}

type TalepCardProps = {
  index: number
  talep: TalepItem
  onChange: (t: TalepItem) => void
  onRemove: () => void
  canRemove: boolean
  /** Inside a dialog the dialog title replaces the card header. */
  embedded?: boolean
}

export default function TalepCard({ index, talep, onChange, onRemove, canRemove, embedded = false }: TalepCardProps) {
  const [mapCenter, setMapCenter] = useState({ lat: talep.lat ?? 37.8714, lng: talep.lng ?? 32.4846 })
  const [mapLoading, setMapLoading] = useState(false)
  const [nearby, setNearby] = useState<{ total: number; properties: { id: string; title: string; latitude: number; longitude: number; distance: number }[] }>({ total: 0, properties: [] })
  const [nearbyError, setNearbyError] = useState('')
  const [nearbyLoading, setNearbyLoading] = useState(false)
  useEffect(() => {
    if (talep.lat == null || talep.lng == null) { setNearby({ total: 0, properties: [] }); setNearbyError(''); setNearbyLoading(false); return }
    const controller = new AbortController()
    setNearbyLoading(true)
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/properties/nearby?lat=${talep.lat}&lng=${talep.lng}&radius=${talep.radiusKm}`, { signal: controller.signal })
        const data = await r.json()
        if (!r.ok) throw new Error(data.error)
        setNearby(data); setNearbyError('')
      } catch (e) { if (!controller.signal.aborted) { setNearby({ total: 0, properties: [] }); setNearbyError(e instanceof Error ? e.message : 'Mülkler yüklenemedi') } }
      finally { if (!controller.signal.aborted) setNearbyLoading(false) }
    }, 300)
    return () => { clearTimeout(timer); controller.abort() }
  }, [talep.lat, talep.lng, talep.radiusKm])
  const [addressQuery, setAddressQuery] = useState(talep.adresAra)
  const [radiusInput, setRadiusInput] = useState(String(talep.radiusKm))
  useEffect(() => setRadiusInput(String(talep.radiusKm)), [talep.radiusKm])

  const ilceSecenekleri = useMemo(() => CITY_DISTRICTS[talep.sehir] ?? [], [talep.sehir])


  const advancedCount = countAdvancedCriteria(talep)
  const [showMore, setShowMore] = useState(advancedCount > 0)

  const latestTalep = useRef(talep)
  latestTalep.current = talep
  const requestId = useRef(0)
  const update = (part: Partial<TalepItem>) => {
    latestTalep.current = { ...latestTalep.current, ...part }
    onChange(latestTalep.current)
  }

  const toggleOzellik = (o: TalepOzellik) => {
    const next = talep.ozellikler.includes(o) ? talep.ozellikler.filter((x) => x !== o) : [...talep.ozellikler, o]
    update({ ozellikler: next })
  }

  const fillAddressFromParsed = (parsed: { address: string; city?: string; district?: string; neighborhood?: string }, adresAraText?: string) => {
    const semtBolge = [parsed.district, parsed.neighborhood].filter(Boolean).join(' / ')
    update({
      sehir: parsed.city ?? '',
      ilce: parsed.district ?? '',
      mahalle: parsed.neighborhood ?? '',
      semtBolge: semtBolge || '',
      ...(adresAraText != null && { adresAra: adresAraText }),
    })
  }

  const handleMapClick = async (lat: number, lng: number) => {
    const request = ++requestId.current
    setMapCenter({ lat, lng })
    update({ lat, lng, sehir: '', ilce: '', mahalle: '', semtBolge: '', adresAra: '' })
    setMapLoading(true)
    try {
      const result = await nominatimReverse(lat, lng)
      if (result && request === requestId.current) {
        const parsed = parseAddressToForm(result)
        fillAddressFromParsed(parsed, result.display_name)
        setAddressQuery(result.display_name)
      }
    } catch {
      toast.error('Adres bilgisi alınamadı.')
    } finally {
      if (request === requestId.current) setMapLoading(false)
    }
  }

  const handleAddressSearch = async () => {
    if (!addressQuery.trim()) return
    const request = ++requestId.current
    setMapLoading(true)
    try {
      const results = await nominatimSearch(addressQuery, !talep.ulke || /^(türkiye|turkiye|turkey)$/i.test(talep.ulke) ? 'tr' : undefined)
      if (request !== requestId.current) return
      if (!results?.length) {
        toast.error('Adres bulunamadı.')
        return
      }
      const first = results[0]
      const lat = parseFloat(first.lat)
      const lng = parseFloat(first.lon)
      setMapCenter({ lat, lng })
      const parsed = parseAddressToForm({ display_name: first.display_name, address: first.address })
      const semtBolge = [parsed.district, parsed.neighborhood].filter(Boolean).join(' / ')
      update({
        lat,
        lng,
        adresAra: addressQuery,
        sehir: parsed.city ?? '',
        ilce: parsed.district ?? '',
        mahalle: parsed.neighborhood ?? '',
        semtBolge: semtBolge || '',
      })
    } catch {
      toast.error('Arama sırasında hata oluştu.')
    } finally {
      if (request === requestId.current) setMapLoading(false)
    }
  }

  const handleMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Konum desteklenmiyor.')
      return
    }
    const request = ++requestId.current
    setMapLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        if (request !== requestId.current) return
        const lat = p.coords.latitude
        const lng = p.coords.longitude
        setMapCenter({ lat, lng })
        update({ lat, lng, sehir: '', ilce: '', mahalle: '', semtBolge: '', adresAra: '' })
        try {
          const result = await nominatimReverse(lat, lng)
          if (result && request === requestId.current) {
            const parsed = parseAddressToForm(result)
            fillAddressFromParsed(parsed, result.display_name)
          }
        } catch {
          // ignore
        } finally {
          if (request === requestId.current) setMapLoading(false)
        }
      },
      () => {
        if (request === requestId.current) setMapLoading(false)
        toast.error('Konum alınamadı.')
      }
    )
  }

  const markerPosition = talep.lat != null && talep.lng != null ? { lat: talep.lat, lng: talep.lng } : null

  return (
    <Card className={embedded ? 'border-0 shadow-none mb-0 bg-transparent' : 'border'}>
      {!embedded && <CardHeader className="d-flex justify-content-between align-items-center bg-light-subtle">
        <CardTitle as="h5" className="mb-0">Talep {index + 1}</CardTitle>
        {canRemove && (
          <Button variant="outline-danger" size="sm" onClick={onRemove}>
            <IconifyIcon icon="solar:trash-bin-2-broken" /> Kaldır
          </Button>
        )}
      </CardHeader>}
      <CardBody className={embedded ? 'p-0' : undefined}>
        {/* Temel bilgiler: talep girmek için yeterli */}
        <Row className="g-2 mb-3">
          <Col md={3}>
            <Form.Group>
              <Form.Label>İşlem Tipi</Form.Label>
              <Form.Select value={talep.islemTipi} onChange={(e) => update({ islemTipi: e.target.value })}>
                <option value="Satılık">Satılık</option>
                <option value="Kiralık">Kiralık</option>
                <option value="Günlük Kiralık">Günlük Kiralık</option>
                <option value="Devren">Devren</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Kategori</Form.Label>
              <Form.Select value={talep.kategori} onChange={(e) => update({ kategori: e.target.value })}>
                <option value="Konut">Konut</option>
                <option value="Ticari">İş Yeri (Ticari)</option>
                <option value="Arsa">Arsa / Tarla</option>
                <option value="Turistik">Turistik Tesis</option>
                <option value="Devremulk">Devremülk</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Bütçe Min</Form.Label>
              <Form.Control value={talep.butceMin} onChange={(e) => update({ butceMin: formatMoneyInput(e.target.value) })} placeholder="" inputMode="numeric" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Bütçe Max</Form.Label>
              <Form.Control value={talep.butceMax} onChange={(e) => update({ butceMax: formatMoneyInput(e.target.value) })} placeholder="" inputMode="numeric" />
            </Form.Group>
          </Col>
        </Row>
        <Row className="g-2 mb-3">
          <Col md={3}>
            <Form.Group>
              <Form.Label>Şehir</Form.Label>
              <Form.Select value={talep.sehir} onChange={(e) => update({ sehir: e.target.value, ilce: '', mahalle: '' })}>
                <option value="">Seçiniz</option>
                {TURKEY_CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>İlçe</Form.Label>
              <Form.Select
                value={talep.ilce}
                onChange={(e) => {
                  const ilce = e.target.value
                  const semt = [ilce, talep.mahalle].filter(Boolean).join(' / ')
                  update({ ilce, semtBolge: semt || talep.semtBolge })
                }}
                disabled={!talep.sehir}
              >
                <option value="">{talep.sehir ? 'İlçe seçiniz' : 'Önce şehir seç'}</option>
                {ilceSecenekleri.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Mahalle</Form.Label>
              <Form.Control
                value={talep.mahalle}
                onChange={(e) => {
                  const mahalle = e.target.value
                  const semt = [talep.ilce, mahalle].filter(Boolean).join(' / ')
                  update({ mahalle, semtBolge: semt || talep.semtBolge })
                }}
                placeholder="Önce ilçe seç"
              />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Oda Min</Form.Label>
              <Form.Control value={talep.odaMin} onChange={(e) => update({ odaMin: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
        </Row>
        {/* Açıklama (kısa) */}
        <Form.Group>
          <Form.Label>Açıklama (kısa)</Form.Label>
          <Form.Control as="textarea" rows={3} value={talep.aciklama} onChange={(e) => update({ aciklama: e.target.value })} placeholder="Örn. okula yakın, ara kat olsun" />
        </Form.Group>

        <Button
          type="button"
          variant="link"
          className="px-0 mt-2"
          aria-expanded={showMore}
          aria-controls={`${talep.id}-more`}
          onClick={() => setShowMore((v) => !v)}
        >
          <IconifyIcon icon={showMore ? 'solar:alt-arrow-up-linear' : 'solar:alt-arrow-down-linear'} className="me-1" />
          {showMore ? 'Ek kriterleri gizle' : 'Daha fazla kriter (harita, m², kat, özellikler…)'}
          {!showMore && advancedCount > 0 && ` · ${advancedCount} dolu`}
        </Button>

        {showMore && (
        <div id={`${talep.id}-more`} className="border-top pt-3 mt-2">
        <Row className="g-2 mb-3">
          <Col md={3}>
            <Form.Group>
              <Form.Label>Durum</Form.Label>
              <Form.Select value={talep.durum} onChange={(e) => update({ durum: e.target.value })}>
                <option value="Aktif">Aktif</option>
                <option value="Pasif">Pasif</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Para Birimi</Form.Label>
              <Form.Select value={talep.paraBirimi} onChange={(e) => update({ paraBirimi: e.target.value })}>
                <option value="TRY">TRY</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Oda Max</Form.Label>
              <Form.Control value={talep.odaMax} onChange={(e) => update({ odaMax: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Banyo Min</Form.Label>
              <Form.Control value={talep.banyoMin} onChange={(e) => update({ banyoMin: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
        </Row>
        <Row className="g-2 mb-3">
          <Col md={3}>
            <Form.Group>
              <Form.Label>Min m²</Form.Label>
              <Form.Control value={talep.minM2} onChange={(e) => update({ minM2: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Max m²</Form.Label>
              <Form.Control value={talep.maxM2} onChange={(e) => update({ maxM2: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Kat Min</Form.Label>
              <Form.Control value={talep.katMin} onChange={(e) => update({ katMin: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Kat Max</Form.Label>
              <Form.Control value={talep.katMax} onChange={(e) => update({ katMax: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
        </Row>
        <Row className="g-2 mb-3">
          <Col md={3}>
            <Form.Group>
              <Form.Label>Bina Yaşı Max</Form.Label>
              <Form.Control value={talep.binaYasiMax} onChange={(e) => update({ binaYasiMax: e.target.value })} placeholder="" />
            </Form.Group>
          </Col>
          <Col md={3}>
            <Form.Group>
              <Form.Label>Ülke</Form.Label>
              <Form.Control value={talep.ulke} onChange={(e) => update({ ulke: e.target.value })} placeholder="Türkiye" />
            </Form.Group>
          </Col>
        </Row>

        {/* Talep Lokasyonu (Harita) */}
        <div className="mb-3">
          <h6 className="mb-2">Talep Lokasyonu (Harita)</h6>
          <p className="text-muted small mb-2">Haritaya tıklayıp merkez seçin. Seçtiğiniz yarıçap haritada mavi alan olarak görünür.</p>
          <Row className="g-3 mb-2 align-items-end">
            <Col xs={12} md={8}>
              <Form.Group controlId={`${talep.id}-address-search`}>
                <Form.Label>Adres / yer ara</Form.Label>
                <InputGroup>
                  <Form.Control
                    placeholder="Örn: Novaland AVM, Selçuklu"
                    value={addressQuery}
                    onChange={(e) => setAddressQuery(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.nativeEvent.isComposing) void handleAddressSearch() } }}
                  />
                  <Button type="button" variant="primary" onClick={handleAddressSearch} disabled={mapLoading || !addressQuery.trim()}>{mapLoading ? 'Aranıyor…' : 'Ara'}</Button>
                </InputGroup>
              </Form.Group>
            </Col>
            <Col xs={12} md={4}>
              <Form.Group controlId={`${talep.id}-radius`}>
                <Form.Label>Yarıçap</Form.Label>
                <InputGroup>
                  <Form.Control aria-label="Yarıçap (km)" type="number" min={0.1} max={100} step={0.1} value={radiusInput}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() } }}
                    onChange={(e) => { const value = e.target.value; setRadiusInput(value); const radius = Number(value); if (value && Number.isFinite(radius) && radius >= 0.1 && radius <= 100) update({ radiusKm: radius }) }}
                    onBlur={() => { const radius = Number(radiusInput); const valid = radiusInput && Number.isFinite(radius) ? Math.min(100, Math.max(0.1, radius)) : talep.radiusKm; setRadiusInput(String(valid)); update({ radiusKm: valid }) }} />
                  <InputGroup.Text>km</InputGroup.Text>
                </InputGroup>
              </Form.Group>
            </Col>
          </Row>
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <Button type="button" variant="outline-primary" size="sm" onClick={handleMyLocation} disabled={mapLoading}>
              <IconifyIcon icon="solar:map-point-wave-bold-duotone" /> Konumumu kullan
            </Button>
            <Button type="button" variant="outline-secondary" size="sm" onClick={() => { ++requestId.current; setMapLoading(false); setAddressQuery(''); update({ lat: null, lng: null, adresAra: '' }); setMapCenter({ lat: 37.8714, lng: 32.4846 }) }}>
              <IconifyIcon icon="solar:eraser-bold-duotone" /> Haritayı temizle
            </Button>
            {markerPosition && <small className="text-muted ms-md-auto">Konum: {markerPosition.lat.toFixed(5)}, {markerPosition.lng.toFixed(5)}</small>}
          </div>
          <p className="text-muted small mb-2">{markerPosition ? `${talep.radiusKm} km yarıçap seçildi. Bölge müşteri talebiyle birlikte kaydedilir.` : 'Arama bölgesini belirlemek için haritadan bir merkez seçin.'}</p>
          <div className="border rounded overflow-hidden">
            <PropertyMapOSM center={mapCenter} markerPosition={markerPosition} radiusKm={talep.radiusKm} properties={nearby.properties} onMapClick={handleMapClick} height={340} />
            {mapLoading && <div className="small text-muted p-1 bg-light">Aranıyor...</div>}
          </div>
        </div>

        {markerPosition && <div className="mb-3 small" aria-live="polite">{nearbyLoading ? 'Bölgedeki mülkler aranıyor…' : nearbyError ? <span className="text-danger">{nearbyError}</span> : <><strong>{talep.radiusKm} km içinde {nearby.total} aktif mülk</strong><span className="text-muted d-block">Konumu kayıtlı mülkler gösterilir. Bütçe ve diğer kriterler akıllı eşleştirmede değerlendirilir.</span>{nearby.properties.slice(0, 5).map(p => <a className="d-block mt-1" key={p.id} href={`/property/details/${p.id}`} target="_blank" rel="noopener noreferrer">{p.title} · {p.distance.toFixed(1)} km</a>)}</>}</div>}
        {/* Semt / Bölge */}
        <Form.Group className="mb-3">
          <Form.Label>Semt / Bölge</Form.Label>
          <Form.Control value={talep.semtBolge} onChange={(e) => update({ semtBolge: e.target.value })} placeholder="Otomatik dolar (istersen düzenleyebilirsin)" />
          <Form.Text className="text-muted">Mahalle seçince burası otomatik ilçe / mahalle olarak dolar. İstersen üzerine ek yapabilirsin.</Form.Text>
        </Form.Group>

        {/* Bölge Fiyatı */}
        <Form.Group className="mb-3">
          <Form.Label>Bölge Fiyatı (opsiyonel)</Form.Label>
          <Form.Control value={talep.bolgeFiyati} onChange={(e) => update({ bolgeFiyati: formatMoneyInput(e.target.value) })} placeholder="Orn: 3.200.000" inputMode="numeric" />
          <Form.Text className="text-muted">İstersen bölge ortalamasını buraya gir; detay ekranında &quot;Bölge fiyatı&quot; olarak görünür.</Form.Text>
        </Form.Group>

        {/* Özellikler */}
        <Form.Group className="mb-3">
          <Form.Label>Özellikler</Form.Label>
          <div className="d-flex flex-wrap gap-3">
            {OZELLIK_LIST.map((o) => (
              <Form.Check key={o} type="checkbox" id={`${talep.id}-${o}`} label={o} checked={talep.ozellikler.includes(o)} onChange={() => toggleOzellik(o)} />
            ))}
          </div>
        </Form.Group>

        {/* Manzara & Aciliyet */}
        <Row className="g-2 mb-3">
          <Col md={4}>
            <Form.Group>
              <Form.Label>Manzara</Form.Label>
              <Form.Select value={talep.manzara} onChange={(e) => update({ manzara: e.target.value })}>
                <option value="yok">yok</option>
                <option value="deniz">deniz</option>
                <option value="doğa">doğa</option>
                <option value="şehir">şehir</option>
              </Form.Select>
            </Form.Group>
          </Col>
          <Col md={4}>
            <Form.Group>
              <Form.Label>Aciliyet</Form.Label>
              <Form.Select value={talep.aciliyet} onChange={(e) => update({ aciliyet: e.target.value })}>
                <option value="normal">normal</option>
                <option value="acil">acil</option>
                <option value="çok acil">çok acil</option>
              </Form.Select>
            </Form.Group>
          </Col>
        </Row>

        {/* Hedef Tarih */}
        <Form.Group className="mb-3">
          <Form.Label>Hedef Tarih</Form.Label>
          <Form.Control type="date" value={talep.hedefTarih} onChange={(e) => update({ hedefTarih: e.target.value })} placeholder="gg.aa.yyyy" />
        </Form.Group>

        {/* Ek Cephe, Isıtma, Özel Kriterler */}
        <Row className="g-2 mb-3">
          <Col md={4}>
            <Form.Group>
              <Form.Label>Ek Cephe (virgüllü)</Form.Label>
              <Form.Control value={talep.ekCephe} onChange={(e) => update({ ekCephe: e.target.value })} placeholder="güney, batı" />
            </Form.Group>
          </Col>
          <Col md={4}>
            <Form.Group>
              <Form.Label>Isıtma</Form.Label>
              <Form.Control value={talep.isitma} onChange={(e) => update({ isitma: e.target.value })} placeholder="yerden / kombi" />
            </Form.Group>
          </Col>
          <Col md={4}>
            <Form.Group>
              <Form.Label>Özel Kriterler (virgüllü)</Form.Label>
              <Form.Control value={talep.ozelKriterler} onChange={(e) => update({ ozelKriterler: e.target.value })} placeholder="jeneratör, deprem izolatörü" />
            </Form.Group>
          </Col>
          <Col xs={12}>
            <Form.Text className="text-muted">Müşterinin özellikle istediği özellikleri yazın.</Form.Text>
          </Col>
        </Row>
        </div>
        )}
      </CardBody>
    </Card>
  )
}
