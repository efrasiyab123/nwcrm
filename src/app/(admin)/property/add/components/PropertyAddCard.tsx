import { Card, CardBody, Col } from 'react-bootstrap'
import { resolvePhotoPreview } from '@/lib/mediaRef'

type PreviewProps = {
  title?: string
  propertyType?: string
  address?: string
  price?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  sqftGross?: number | null
  floor?: number | null
  status?: string
  coverPhotoName?: string
  imageUrls?: string[]
  currencyCode?: string
  listingType?: string
}
export default function PropertyAddCard(p: PreviewProps) {
  const photos = p.imageUrls || []
  const cover = resolvePhotoPreview(p.coverPhotoName || photos[0])
  const labels: Record<string, string> = {
    Active: 'Aktif',
    Passive: 'Pasif',
    Sale: 'Satılık',
    Satilik: 'Satılık',
    Rent: 'Kiralık',
    Kiralik: 'Kiralık',
  }
  return (
    <Col xl={3} lg={4}>
      <Card className="property-live-preview sticky-lg-top" style={{ top: 90, zIndex: 1 }}>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <span className="text-uppercase small fw-semibold text-muted">Canlı önizleme</span>
            <span className="badge bg-primary-subtle text-primary">Taslak</span>
          </div>
          {cover ? (
            <img
              loading="lazy"
              decoding="async"
              src={cover}
              alt={p.title || 'Mülk kapak fotoğrafı'}
              className="w-100 rounded-3 object-fit-cover"
              style={{ aspectRatio: '4/3' }}
            />
          ) : (
            <div
              className="preview-placeholder rounded-3 d-flex flex-column align-items-center justify-content-center text-center p-4"
              style={{ aspectRatio: '4/3' }}>
              <span className="fs-1 mb-2">＋</span>
              <span>Kapak fotoğrafınız burada görünecek</span>
            </div>
          )}
          {photos.length > 1 && (
            <div className="d-flex gap-2 mt-2 overflow-auto">
              {photos.slice(0, 5).map((src) => (
                <img
                  loading="lazy"
                  decoding="async"
                  key={src}
                  src={resolvePhotoPreview(src) || ''}
                  alt="Mülk fotoğrafı"
                  width={44}
                  height={44}
                  className="rounded object-fit-cover"
                />
              ))}
              {photos.length > 5 && <span className="small align-self-center">+{photos.length - 5}</span>}
            </div>
          )}
          <div className="d-flex gap-2 my-3">
            <span className="badge bg-primary-subtle text-primary">{labels[p.listingType || ''] || p.listingType || 'İlan türü'}</span>
            <span className="badge bg-success-subtle text-success">{labels[p.status || ''] || p.status || 'Aktif'}</span>
          </div>
          <h4 className="fw-semibold text-break">{p.title?.trim() || 'İlan başlığı'}</h4>
          <p className="text-muted small">{p.address?.trim() || 'Adres henüz seçilmedi'}</p>
          <div className="fs-24 fw-semibold my-3">
            {p.price != null && Number.isFinite(p.price) ? `${p.price.toLocaleString('tr-TR')} ${p.currencyCode || 'TRY'}` : 'Fiyat bekleniyor'}
          </div>
          <div className="d-flex flex-wrap gap-2">
            {[
              p.propertyType,
              Number.isFinite(p.bedrooms) && p.bedrooms != null ? `${p.bedrooms} oda` : null,
              Number.isFinite(p.bathrooms) && p.bathrooms != null ? `${p.bathrooms} banyo` : null,
              Number.isFinite(p.sqftGross) && p.sqftGross != null ? `${p.sqftGross} m²` : null,
              Number.isFinite(p.floor) && p.floor != null ? `${p.floor}. kat` : null,
            ]
              .filter(Boolean)
              .map((x, i) => (
                <span key={i} className="badge bg-light text-body border">
                  {x}
                </span>
              ))}
          </div>
          <p className="small text-muted mt-3 mb-0">Bilgiler ve yüklenen fotoğraflar burada anlık güncellenir.</p>
        </CardBody>
      </Card>
    </Col>
  )
}
