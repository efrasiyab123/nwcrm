'use client'

import dynamic from 'next/dynamic'
import { Card, CardBody, Badge, Button } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

const PropertyMapOSM = dynamic(
  () => import('@/app/(admin)/property/add/components/PropertyMapOSM'),
  { ssr: false }
)

type RoomItem = {
  label: string
  level: 'Minor' | 'Major'
  description: string
  photoUrls: string[]
}

type Room = {
  roomName: string
  items: RoomItem[]
}

type Details = {
  addressVerified?: boolean | null
  tapuType?: string | null
  legal?: Record<string, string | null>
  building?: Record<string, unknown>
  systems?: Record<string, unknown>
  extras?: Record<string, unknown>
}

type MediaItem = { path: string; caption?: string | null }

type Payload = {
  propertyTitle?: string
  locationApprox?: string | null
  locationLat?: number | null
  locationLng?: number | null
  riskLevel?: string
  riskScore?: number
  totalIssuesCount?: number
  debtOrLienDetected?: boolean
  documentsAvailable?: boolean
  rooms?: Room[]
  generalAssessment?: string | null
  suitableForSale?: boolean | null
  estimatedCostRange?: string | null
  generatedAt?: string
  details?: Details | null
  mediaByCategory?: Record<string, MediaItem[]> | null
}

const riskVariant: Record<string, string> = {
  LOW: 'success',
  MEDIUM: 'info',
  HIGH: 'warning',
  CRITICAL: 'danger',
}

function evetHayir(value: unknown): string {
  if (value === true || value === 'E' || value === 'Evet') return 'Evet'
  if (value === false || value === 'H' || value === 'Hayır') return 'Hayır'
  return '—'
}

function extraLabel(value: unknown): string {
  if (value === 'yok') return 'Yok'
  if (value === 'var') return 'Var'
  if (value === 'sorun_var') return 'Sorun var'
  return value != null && value !== '' ? String(value) : '—'
}

function mediaUrl(path: string): string {
  if (path.startsWith('http')) return path
  return path.startsWith('/') ? path : `/${path}`
}

function MediaGallery({ items, title }: { items: MediaItem[]; title: string }) {
  if (!items?.length) return null
  return (
    <div className="mt-2">
      <strong className="small text-muted d-block mb-1">{title}</strong>
      <div className="d-flex flex-wrap gap-2">
        {items.map((m, i) => {
          const src = mediaUrl(m.path)
          const isPdf = m.path.toLowerCase().endsWith('.pdf')
          return (
            <div key={i} className="position-relative">
              {isPdf ? (
                <a href={src} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-secondary">
                  <IconifyIcon icon="solar:document-bold" className="me-1" />
                  Belge {i + 1}
                </a>
              ) : (
                <a href={src} target="_blank" rel="noopener noreferrer">
                  <img
                    src={src}
                    alt={m.caption || ''}
                    style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 6 }}
                    className="border"
                  />
                </a>
              )}
              {m.caption && <small className="d-block text-muted text-center">{m.caption}</small>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default function InspectionPublicReportView({
  payload,
  generatedAt,
}: {
  payload: Payload
  generatedAt: Date
}) {
  const p = payload ?? {}
  const d = (p.details ?? {}) as Details
  const mediaByCategory = (p.mediaByCategory ?? {}) as Record<string, MediaItem[]>

  const hasLocation = p.locationLat != null && p.locationLng != null && Number.isFinite(p.locationLat) && Number.isFinite(p.locationLng)
  const mapCenter = hasLocation ? { lat: Number(p.locationLat), lng: Number(p.locationLng) } : { lat: 41.015137, lng: 28.97953 }
  const markerPosition = hasLocation ? { lat: Number(p.locationLat), lng: Number(p.locationLng) } : null

  const handlePrint = () => {
    window.print()
  }

  return (
    <>
      <div className="d-flex justify-content-end mb-2 no-print">
        <Button variant="primary" onClick={handlePrint}>
          <IconifyIcon icon="solar:printer-minimalistic-bold" className="me-1" />
          Raporu yazdır
        </Button>
      </div>

      <Card className="inspection-public-report">
        <CardBody>
          <h4 className="mb-2">Şeffaf Hasar Raporu</h4>
          <p className="text-muted small mb-3">
            Bu rapor alıcı bilgilendirmesi içindir. Kontrol edilen tüm maddeler ve yüklenen belge/fotoğraflar aşağıda yer alır.
          </p>

          <div className="mb-3">
            <strong>{p.propertyTitle ?? 'İlan'}</strong>
            {p.locationApprox && (
              <p className="text-muted small mb-0">{p.locationApprox}</p>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2 mb-4">
            <Badge bg={riskVariant[p.riskLevel ?? ''] ?? 'secondary'}>
              Risk: {p.riskLevel ?? '—'} ({p.riskScore ?? 0})
            </Badge>
            <Badge bg="light" text="dark">
              Toplam sorun: {p.totalIssuesCount ?? 0}
            </Badge>
            <Badge bg={p.debtOrLienDetected ? 'warning' : 'success'}>
              Borç/Şerh: {p.debtOrLienDetected ? 'Tespit edildi' : 'Yok'}
            </Badge>
            <Badge bg="light" text="dark">
              Belge: {p.documentsAvailable ? 'Mevcut' : 'Yok'}
            </Badge>
          </div>

          {/* Konum ve harita */}
          <Card className="mb-3">
            <CardBody className="py-3">
              <h6 className="mb-2">Konum</h6>
              <p className="text-muted small mb-2">
                Kontrolün yapıldığı konum. Adres doğruluğu: <strong>{evetHayir(d.addressVerified)}</strong>
              </p>
              {hasLocation ? (
                <>
                  <p className="small mb-2">
                    Enlem: {Number(p.locationLat).toFixed(5)}, Boylam: {Number(p.locationLng).toFixed(5)}
                  </p>
                  <div className="border rounded overflow-hidden" style={{ height: 220 }}>
                    <PropertyMapOSM
                      center={mapCenter}
                      markerPosition={markerPosition}
                      height={220}
                      onMapClick={() => {}}
                    />
                  </div>
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${p.locationLat}&mlon=${p.locationLng}#map=17/${p.locationLat}/${p.locationLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="small mt-1 d-inline-block"
                  >
                    Konumu haritada aç
                  </a>
                </>
              ) : (
                <p className="text-muted small mb-0">Konum bilgisi rapora eklenmemiş.</p>
              )}
            </CardBody>
          </Card>

          {/* Bina girişi / Bina önü fotoğrafı */}
          {mediaByCategory.identity?.length > 0 && (
            <Card className="mb-3">
              <CardBody className="py-3">
                <h6 className="mb-2">Bina girişi / Bina önü fotoğrafı</h6>
                <p className="text-muted small mb-2">Saha kontrolü sırasında çekilen bina girişi görüntüleri.</p>
                <MediaGallery items={mediaByCategory.identity} title="" />
              </CardBody>
            </Card>
          )}

          {/* Kimlik & Konum (özet) */}
          <Card className="mb-3">
            <CardBody className="py-3">
              <h6 className="mb-2">Kimlik ve konum özeti</h6>
              <table className="table table-sm table-borderless mb-0">
                <tbody>
                  <tr>
                    <td className="text-muted" style={{ width: '50%' }}>Adres doğruluğu</td>
                    <td>{evetHayir(d.addressVerified)}</td>
                  </tr>
                </tbody>
              </table>
            </CardBody>
          </Card>

          {/* Tapu / Hukuk + yüklenen belgeler */}
          <Card className="mb-3">
            <CardBody className="py-3">
              <h6 className="mb-2">Tapu / Hukuk / Borç / Şerh</h6>
              <table className="table table-sm table-borderless mb-0">
                <tbody>
                  <tr>
                    <td className="text-muted" style={{ width: '50%' }}>Tapu türü</td>
                    <td>{d.tapuType?.trim() || '—'}</td>
                  </tr>
                  {d.legal && (
                    <>
                      <tr><td className="text-muted">İpotek var mı?</td><td>{d.legal.hasIpotek ?? '—'}</td></tr>
                      <tr><td className="text-muted">Haciz var mı?</td><td>{d.legal.hasHaciz ?? '—'}</td></tr>
                      <tr><td className="text-muted">İntifa var mı?</td><td>{d.legal.hasIntifa ?? '—'}</td></tr>
                      <tr><td className="text-muted">Aile konutu şerhi var mı?</td><td>{d.legal.aileKonutuSerhiVar ?? '—'}</td></tr>
                      <tr><td className="text-muted">Belediye borcu var mı?</td><td>{d.legal.belediyeBorcuVar ?? '—'}</td></tr>
                      <tr><td className="text-muted">Aidat borcu var mı?</td><td>{d.legal.aidatBorcuVar ?? '—'}</td></tr>
                    </>
                  )}
                </tbody>
              </table>
              {mediaByCategory.legal?.length > 0 && (
                <MediaGallery items={mediaByCategory.legal} title="Yüklenen tapu / borç şerh belgeleri" />
              )}
            </CardBody>
          </Card>

          {/* Bina */}
          {d.building && typeof d.building === 'object' && Object.keys(d.building).length > 0 && (
            <Card className="mb-3">
              <CardBody className="py-3">
                <h6 className="mb-2">Bina genel durumu</h6>
                <table className="table table-sm table-borderless mb-0">
                  <tbody>
                    <tr><td className="text-muted" style={{ width: '50%' }}>Bina yaşı</td><td>{d.building.buildingAge != null ? String(d.building.buildingAge) : '—'}</td></tr>
                    <tr><td className="text-muted">Kat sayısı</td><td>{d.building.totalFloors != null ? String(d.building.totalFloors) : '—'}</td></tr>
                    <tr><td className="text-muted">Asansör var mı?</td><td>{evetHayir(d.building.hasElevator)}</td></tr>
                    <tr><td className="text-muted">Dış cephe çatlak?</td><td>{evetHayir(d.building.facadeCrack)}</td></tr>
                    <tr><td className="text-muted">Çatı/teras su izi?</td><td>{evetHayir(d.building.roofWaterStain)}</td></tr>
                    <tr><td className="text-muted">Ortak alan rutubet?</td><td>{evetHayir(d.building.commonAreaHumidity)}</td></tr>
                  </tbody>
                </table>
              </CardBody>
            </Card>
          )}

          {/* Tesisat / Elektrik / Isıtma + ilgili fotoğraflar */}
          {d.systems && typeof d.systems === 'object' && Object.keys(d.systems).length > 0 && (
            <Card className="mb-3">
              <CardBody className="py-3">
                <h6 className="mb-2">Tesisat / Elektrik / Isıtma</h6>
                <table className="table table-sm table-borderless mb-0">
                  <tbody>
                    <tr><td className="text-muted" style={{ width: '50%' }}>Elektrik sorun var mı?</td><td>{evetHayir(d.systems.electricIssue)}</td></tr>
                    <tr><td className="text-muted">Su / tesisat sorun var mı?</td><td>{evetHayir(d.systems.plumbingIssue)}</td></tr>
                    <tr><td className="text-muted">Isıtma sorun var mı?</td><td>{evetHayir(d.systems.heatingIssue)}</td></tr>
                  </tbody>
                </table>
                {evetHayir(d.systems.electricIssue) === 'Evet' && mediaByCategory.systems_electric?.length > 0 && (
                  <MediaGallery items={mediaByCategory.systems_electric} title="Elektrik ile ilgili yüklenen fotoğraflar" />
                )}
                {evetHayir(d.systems.plumbingIssue) === 'Evet' && mediaByCategory.systems_plumbing?.length > 0 && (
                  <MediaGallery items={mediaByCategory.systems_plumbing} title="Su / tesisat ile ilgili yüklenen fotoğraflar" />
                )}
                {evetHayir(d.systems.heatingIssue) === 'Evet' && mediaByCategory.systems_heating?.length > 0 && (
                  <MediaGallery items={mediaByCategory.systems_heating} title="Isıtma ile ilgili yüklenen fotoğraflar" />
                )}
              </CardBody>
            </Card>
          )}

          {/* Ek alanlar + fotoğraflar */}
          {(d.extras && typeof d.extras === 'object' && (d.extras.havuz != null || d.extras.bahce != null || d.extras.garaj != null)) && (
            <Card className="mb-3">
              <CardBody className="py-3">
                <h6 className="mb-2">Ek alanlar</h6>
                <table className="table table-sm table-borderless mb-0">
                  <tbody>
                    <tr><td className="text-muted" style={{ width: '50%' }}>Havuz</td><td>{extraLabel(d.extras.havuz)}</td></tr>
                    <tr><td className="text-muted">Bahçe</td><td>{extraLabel(d.extras.bahce)}</td></tr>
                    <tr><td className="text-muted">Garaj / Depo</td><td>{extraLabel(d.extras.garaj)}</td></tr>
                  </tbody>
                </table>
                {(extraLabel(d.extras.havuz) !== 'Yok' && extraLabel(d.extras.havuz) !== '—') && mediaByCategory.extras_havuz?.length > 0 && (
                  <MediaGallery items={mediaByCategory.extras_havuz} title="Havuz ile ilgili fotoğraflar" />
                )}
                {(extraLabel(d.extras.bahce) !== 'Yok' && extraLabel(d.extras.bahce) !== '—') && mediaByCategory.extras_bahce?.length > 0 && (
                  <MediaGallery items={mediaByCategory.extras_bahce} title="Bahçe ile ilgili fotoğraflar" />
                )}
                {(extraLabel(d.extras.garaj) !== 'Yok' && extraLabel(d.extras.garaj) !== '—') && mediaByCategory.extras_garaj?.length > 0 && (
                  <MediaGallery items={mediaByCategory.extras_garaj} title="Garaj / depo ile ilgili fotoğraflar" />
                )}
              </CardBody>
            </Card>
          )}

          {/* Sonuç */}
          <Card className="mb-3">
            <CardBody className="py-3">
              <h6 className="mb-2">Sonuç ve öneri</h6>
              <table className="table table-sm table-borderless mb-0">
                <tbody>
                  <tr><td className="text-muted" style={{ width: '50%' }}>Genel değerlendirme</td><td>{p.generalAssessment ?? '—'}</td></tr>
                  <tr><td className="text-muted">Satışa uygun mu?</td><td>{evetHayir(p.suitableForSale)}</td></tr>
                  <tr><td className="text-muted">Tahmini masraf aralığı</td><td>{p.estimatedCostRange ?? '—'}</td></tr>
                </tbody>
              </table>
            </CardBody>
          </Card>

          {/* Oda bazlı bulgular + fotoğraflar */}
          {Array.isArray(p.rooms) && p.rooms.length > 0 && (
            <div className="mt-3">
              <h5 className="mb-2">Oda bazlı bulgular</h5>
              {p.rooms.map((room) => (
                <Card key={room.roomName} className="mb-2">
                  <CardBody className="py-2">
                    <strong>{room.roomName}</strong>
                    {room.items?.length > 0 ? (
                      <ul className="mb-0 mt-1 ps-3">
                        {room.items.map((item, i) => (
                          <li key={i}>
                            <Badge bg={item.level === 'Major' ? 'danger' : 'warning'} className="me-1">
                              {item.level === 'Major' ? 'Büyük sorun' : 'Küçük sorun'}
                            </Badge>
                            {item.label}: {item.description || '—'}
                            {item.photoUrls?.length > 0 && (
                              <div className="d-flex flex-wrap gap-1 mt-1">
                                {item.photoUrls.map((url, j) => {
                                  const src = mediaUrl(url)
                                  return (
                                    <a key={j} href={src} target="_blank" rel="noopener noreferrer">
                                      <img src={src} alt="" style={{ maxWidth: 100, maxHeight: 80, objectFit: 'cover', borderRadius: 4 }} className="border" />
                                    </a>
                                  )
                                })}
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-muted small mb-0">Sorun yok</p>
                    )}
                  </CardBody>
                </Card>
              ))}
            </div>
          )}

          <p className="text-muted small mt-3 mb-0">
            Rapor tarihi: {new Date(generatedAt).toLocaleString('tr-TR')}
          </p>
        </CardBody>
      </Card>

      <style
        dangerouslySetInnerHTML={{
          __html: `@media print{body *{visibility:hidden}.inspection-public-report,.inspection-public-report *{visibility:visible}.inspection-public-report{position:absolute;left:0;top:0;width:100%}.no-print{display:none!important}}`,
        }}
      />
    </>
  )
}
