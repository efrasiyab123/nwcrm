'use client'

import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { Card, CardBody, Col } from 'react-bootstrap'
import { useCustomerAddPreview } from '../context/CustomerAddPreviewContext'

export default function CustomerAddCard() {
  const { preview } = useCustomerAddPreview()

  const tipLabel = preview.tip === 'Firma' ? 'Firma' : 'Kişi'
  const konum = [preview.sehir, preview.ilce, preview.mahalle].filter(Boolean).join(', ') || '—'

  return (
    <Col xl={3} lg={12}>
      <Card className="h-100 overflow-hidden">
        <CardBody className="d-flex flex-column p-3">
          <h5 className="mb-3 text-dark fw-semibold border-bottom pb-2">Müşteri Özeti</h5>
          <div className="flex-grow-1 overflow-auto" style={{ maxHeight: 'calc(100vh - 220px)', minHeight: 200 }}>
            <div className="small">
              <div className="mb-2">
                <span className="text-muted d-block">Tip</span>
                <span className="fw-medium">{tipLabel}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Ad Soyad</span>
                <span className="fw-medium">{preview.adSoyad || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Firma Adı</span>
                <span className="fw-medium">{preview.firmaAdi || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">E-posta</span>
                <span className="fw-medium">{preview.email || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Telefon</span>
                <span className="fw-medium">{preview.telefon || '—'}</span>
              </div>
              {preview.telefon2 ? (
                <div className="mb-2">
                  <span className="text-muted d-block">Telefon 2</span>
                  <span className="fw-medium">{preview.telefon2}</span>
                </div>
              ) : null}
              <div className="mb-2">
                <span className="text-muted d-block">Adres</span>
                <span className="fw-medium text-break">{preview.adres || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Şehir / İlçe / Mahalle</span>
                <span className="fw-medium">{konum}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Kaynak</span>
                <span className="fw-medium">{preview.kaynak || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Puan (0-10)</span>
                <span className="fw-medium">{preview.puan != null ? preview.puan : '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Etiketler</span>
                <span className="fw-medium text-break">{preview.etiketler || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Sevmez</span>
                <span className="fw-medium text-break">{preview.sevmez || '—'}</span>
              </div>
              <div className="mb-2">
                <span className="text-muted d-block">Özel Not</span>
                <span className="fw-medium text-break">{preview.ozelNot ? (preview.ozelNot.length > 80 ? preview.ozelNot.slice(0, 80) + '…' : preview.ozelNot) : '—'}</span>
              </div>
              <div className="mb-2 d-flex align-items-center gap-1">
                <IconifyIcon icon="solar:clipboard-list-bold-duotone" width={18} height={18} className="text-primary" />
                <span className="text-muted">Talepler:</span>
                <span className="fw-medium">{preview.taleplerCount} adet</span>
              </div>
              <div className="mb-2 d-flex align-items-center gap-1">
                <IconifyIcon icon="solar:clock-circle-bold-duotone" width={18} height={18} className="text-primary" />
                <span className="text-muted">Zaman çizelgesi:</span>
                <span className="fw-medium">{preview.timelineCount} kayıt</span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>
    </Col>
  )
}
