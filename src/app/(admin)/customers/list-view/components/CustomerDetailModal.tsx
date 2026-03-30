'use client'

import { useEffect, useState } from 'react'
import {
  Modal,
  ModalBody,
  ModalHeader,
  ModalTitle,
  Row,
  Col,
  Badge,
} from 'react-bootstrap'

type CustomerRecord = {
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
  kategori?: string
  islemTipi?: string
  paraBirimi?: string
  butceMin?: string
  butceMax?: string
  minM2?: string
  maxM2?: string
  odaMin?: string
  odaMax?: string
  banyoMin?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  aciklama?: string
  ozelKriterler?: string
  [key: string]: unknown
}

function TalepBlok({ t, index }: { t: TalepLike; index: number }) {
  const parts: string[] = []
  if (t.kategori) parts.push(t.kategori)
  if (t.islemTipi) parts.push(t.islemTipi)
  const butce =
    t.butceMin || t.butceMax
      ? [t.butceMin, t.butceMax].filter(Boolean).join(' - ')
      : ''
  if (butce) parts.push(`${butce} ${t.paraBirimi || 'TRY'}`)
  const m2 =
    t.minM2 || t.maxM2 ? [t.minM2, t.maxM2].filter(Boolean).join('-') + ' m²' : ''
  if (m2) parts.push(m2)
  const oda =
    t.odaMin || t.odaMax
      ? [t.odaMin, t.odaMax].filter(Boolean).join('+') + ' oda'
      : ''
  if (oda) parts.push(oda)
  if (t.banyoMin) parts.push(`${t.banyoMin} banyo`)
  const konum = [t.sehir, t.ilce, t.mahalle].filter(Boolean).join(', ')
  if (konum) parts.push(konum)
  if (t.aciklama) parts.push(`Açıklama: ${t.aciklama}`)
  if (t.ozelKriterler) parts.push(`Kriter: ${t.ozelKriterler}`)

  return (
    <div className="border rounded p-2 mb-2 bg-light-subtle">
      <strong className="small text-primary">Talep {index + 1}</strong>
      <div className="small mt-1">{parts.join(' • ') || '—'}</div>
    </div>
  )
}

export default function CustomerDetailModal({
  customer,
  show,
  onHide,
}: {
  customer: CustomerRecord | null
  show: boolean
  onHide: () => void
}) {
  const [lienAlert, setLienAlert] = useState<{ hasActiveLien: boolean; activeCount?: number; blockingCount?: number; remainingAmount?: number; restricted?: boolean } | null>(null)

  useEffect(() => {
    if (!show || !customer?.id) return
    fetch(`/api/uyap/icra/alerts/customer/${customer.id}`)
      .then((r) => r.json())
      .then((d) => setLienAlert(d))
      .catch(() => setLienAlert(null))
  }, [show, customer?.id])

  if (!customer) return null

  const taleplerList = Array.isArray(customer.talepler)
    ? (customer.talepler as TalepLike[])
    : []

  return (
    <Modal show={show} onHide={onHide} size="lg" scrollable className="fade">
      <ModalHeader closeButton>
        <ModalTitle>
          {customer.adSoyad}
          {customer.firmaAdi ? ` — ${customer.firmaAdi}` : ''}
          <Badge bg={customer.durum === 'Aktif' ? 'success' : 'secondary'} className="ms-2">
            {customer.durum ?? '—'}
          </Badge>
        </ModalTitle>
      </ModalHeader>
      <ModalBody>
        {lienAlert?.hasActiveLien ? (
          <div className="alert alert-danger py-2">
            <strong>Haciz Uyarısı:</strong> Bu müşteriye bağlı mülklerde aktif haciz var.
            {' '}Kayıt: {lienAlert.activeCount || 0}
            {' '}| Satışa engel: {lienAlert.blockingCount || 0}
            {' '}| Kalan risk: {(lienAlert.remainingAmount || 0).toLocaleString('tr-TR')} TL
          </div>
        ) : null}
        <Row className="g-3">
          <Col xs={12}>
            <h6 className="text-muted border-bottom pb-1">İletişim</h6>
            <div className="small">
              <span className="fw-medium">Telefon:</span> {customer.telefon}
              {customer.telefon2 ? ` • ${customer.telefon2}` : ''}
              <br />
              <span className="fw-medium">E-posta:</span> {customer.email}
            </div>
          </Col>
          <Col xs={12} md={6}>
            <h6 className="text-muted border-bottom pb-1">Konum</h6>
            <div className="small">
              {[customer.ulke, customer.sehir, customer.ilce, customer.mahalle]
                .filter(Boolean)
                .join(', ') || '—'}
              {customer.adres ? <br /> : null}
              {customer.adres ? <span className="fw-medium">Adres:</span> : null}
              {customer.adres ? ` ${customer.adres}` : null}
            </div>
          </Col>
          <Col xs={12} md={6}>
            <h6 className="text-muted border-bottom pb-1">Diğer</h6>
            <div className="small">
              <span className="fw-medium">Tip:</span> {customer.tip ?? '—'} •{' '}
              <span className="fw-medium">Kaynak:</span> {customer.kaynak ?? '—'}
              <br />
              <span className="fw-medium">Bütçe aralığı:</span>{' '}
              {[customer.aralikMin, customer.aralikMax].filter(Boolean).join(' - ') || '—'}
              {customer.etiketler ? (
                <>
                  <br />
                  <span className="fw-medium">Etiketler:</span> {customer.etiketler}
                </>
              ) : null}
              {customer.ozelNot ? (
                <>
                  <br />
                  <span className="fw-medium">Özel not:</span> {customer.ozelNot}
                </>
              ) : null}
            </div>
          </Col>
          {customer.tip === 'Firma' && (customer.tcNo || customer.vergiNo || customer.vergiDairesi) && (
            <Col xs={12}>
              <h6 className="text-muted border-bottom pb-1">Firma bilgileri</h6>
              <div className="small">
                {customer.tcNo ? <>TC: {customer.tcNo} </> : null}
                {customer.vergiNo ? <>Vergi No: {customer.vergiNo} </> : null}
                {customer.vergiDairesi ? <>Vergi dairesi: {customer.vergiDairesi}</> : null}
              </div>
            </Col>
          )}
          <Col xs={12}>
            <h6 className="text-muted border-bottom pb-1">Talepler</h6>
            {taleplerList.length === 0 ? (
              <div className="small text-muted">Talep yok</div>
            ) : (
              taleplerList.map((t, i) => <TalepBlok key={i} t={t} index={i} />)
            )}
          </Col>
        </Row>
      </ModalBody>
    </Modal>
  )
}
