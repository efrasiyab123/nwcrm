import type { ReactNode } from 'react'
import CustomerAdvisor from '@/components/crm/CustomerAdvisor'
import CustomerPropertyOffers from '@/components/crm/CustomerPropertyOffers'
import RequestLocation from '@/components/crm/RequestLocation'
import CustomerPreferences from '@/components/crm/CustomerPreferences'
import SalesWorkspace from '@/components/crm/SalesWorkspace'
import MeetingTimeline from '@/components/crm/MeetingTimeline'
import Link from 'next/link'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'

type Customer = {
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
}

type TalepLike = {
  durum?: string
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
  katMin?: string
  katMax?: string
  binaYasiMax?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  ozellikler?: string[]
  manzara?: string
  aciliyet?: string
  hedefTarih?: string
  ekCephe?: string
  isitma?: string
  ozelKriterler?: string
  aciklama?: string
  [key: string]: unknown
}

type TimelineEntryLike = {
  id?: string
  time?: string
  text?: string
  date?: string
  createdAt?: number
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (value == null || value === '') return null
  return (
    <div className="mb-2">
      <span className="text-muted small d-block">{label}</span>
      <span className="fw-medium">{value}</span>
    </div>
  )
}

function TalepCard({ t, index }: { t: TalepLike; index: number }) {
  const butce = [t.butceMin, t.butceMax].filter(Boolean).join(' - ')
  const m2 = [t.minM2, t.maxM2].filter(Boolean).join(' - ')
  const oda = [t.odaMin, t.odaMax].filter(Boolean).join(' - ')
  const kat = [t.katMin, t.katMax].filter(Boolean).join('-')
  const konum = [t.sehir, t.ilce, t.mahalle].filter(Boolean).join(', ')

  return (
    <Card className="border shadow-none mb-3">
      <CardHeader className="py-2 px-3 bg-light-subtle d-flex align-items-center justify-content-between">
        <span className="fw-semibold text-primary">Talep {index + 1}</span>
        {t.durum && (
          <Badge bg={t.durum === 'Aktif' ? 'success' : 'secondary'} className="text-capitalize">
            {t.durum}
          </Badge>
        )}
      </CardHeader>
      <CardBody className="py-3 px-3">
        <Row className="g-2 small">
          {(t.kategori || t.islemTipi) && (
            <Col xs={12}>
              <span className="text-muted">İşlem:</span>{' '}
              {[t.kategori, t.islemTipi].filter(Boolean).join(' • ')}
            </Col>
          )}
          {butce && (
            <Col xs={12} md={6}>
              <span className="text-muted">Bütçe:</span> {butce} {t.paraBirimi || 'TRY'}
            </Col>
          )}
          {(t.minM2 || t.maxM2) && (
            <Col xs={12} md={6}>
              <span className="text-muted">m²:</span> {m2} m²
            </Col>
          )}
          {(t.odaMin || t.odaMax) && (
            <Col xs={12} md={6}>
              <span className="text-muted">Oda:</span> {oda}
            </Col>
          )}
          {t.banyoMin && (
            <Col xs={12} md={6}>
              <span className="text-muted">Banyo:</span> {t.banyoMin}
            </Col>
          )}
          {(t.katMin || t.katMax) && (
            <Col xs={12} md={6}>
              <span className="text-muted">Kat:</span> {kat}
            </Col>
          )}
          {t.binaYasiMax && (
            <Col xs={12} md={6}>
              <span className="text-muted">Bina yaşı max:</span> {t.binaYasiMax}
            </Col>
          )}
          {konum && (
            <Col xs={12}>
              <span className="text-muted">Konum:</span> {konum}
            </Col>
          )}
          {t.ozellikler && Array.isArray(t.ozellikler) && t.ozellikler.length > 0 && (
            <Col xs={12}>
              <span className="text-muted">Özellikler:</span> {(t.ozellikler as string[]).join(', ')}
            </Col>
          )}
          {t.aciliyet && (
            <Col xs={12} md={6}>
              <span className="text-muted">Aciliyet:</span> {t.aciliyet}
            </Col>
          )}
          {t.hedefTarih && (
            <Col xs={12} md={6}>
              <span className="text-muted">Hedef tarih:</span> {t.hedefTarih}
            </Col>
          )}
          {t.aciklama && (
            <Col xs={12}>
              <span className="text-muted">Açıklama:</span> {t.aciklama}
            </Col>
          )}
          {[
            ['Semt / bölge', t.semtBolge], ['Bölge fiyatı', t.bolgeFiyati],
            ['Manzara', t.manzara], ['Cephe', t.ekCephe], ['Isıtma', t.isitma],
          ].filter(([, value]) => typeof value === 'string' && value && value !== 'yok').map(([label, value]) => (
            <Col xs={12} md={6} key={String(label)}><span className="text-muted">{String(label)}:</span> {String(value)}</Col>
          ))}
          {t.ozelKriterler && (
            <Col xs={12}>
              <span className="text-muted">Özel kriterler:</span> {t.ozelKriterler}
            </Col>
          )}
        </Row>
        <RequestLocation lat={t.lat} lng={t.lng} radiusKm={t.radiusKm} />
      </CardBody>
    </Card>
  )
}

export default function CustomerDetailContent({ customer, section = 'profile', editor }: { customer: Customer; section?: string; editor?: ReactNode }) {
  const taleplerList = Array.isArray(customer.talepler) ? (customer.talepler as TalepLike[]) : []
  const timelineList = Array.isArray(customer.timeline) ? (customer.timeline as TimelineEntryLike[]) : []

  return (
    <>
      {/* Başlık + aksiyonlar */}
      <Card className="border-0 shadow-sm mb-3">
        <CardBody className="py-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="avatar-xl bg-primary-subtle rounded-circle d-flex align-items-center justify-content-center">
                <span className="text-primary fw-bold fs-24">{(customer.adSoyad || '?')[0]}</span>
              </div>
              <div>
                <h4 className="mb-1 fw-semibold">{customer.adSoyad}</h4>
                {customer.firmaAdi && (
                  <p className="text-muted mb-1 small">{customer.firmaAdi}</p>
                )}
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Badge
                    bg={customer.durum === 'Aktif' ? 'success' : 'secondary'}
                    className="text-capitalize"
                  >
                    {customer.durum ?? '—'}
                  </Badge>
                  {customer.tip && (
                    <Badge bg="light" text="dark" className="text-capitalize">
                      {customer.tip}
                    </Badge>
                  )}
                  {customer.puan != null && customer.puan > 0 && (
                    <Badge bg="warning" text="dark">
                      Puan: {customer.puan}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="d-flex gap-2">
              {section !== 'edit' && <Link href={`/customers/details?id=${customer.id}&section=edit`} className="btn btn-outline-primary btn-sm">
                  <IconifyIcon icon="solar:pen-2-broken" className="me-1" />
                  Düzenle
                </Link>}
              <Link href="/customers/list-view" className="btn btn-outline-secondary btn-sm">
                  <IconifyIcon icon="solar:arrow-left-outline" className="me-1" />
                  Listeye dön
                </Link>
            </div>
          </div>
        </CardBody>
      </Card>

      <nav className="d-flex flex-wrap gap-2 mb-3" aria-label="Müşteri profil bölümleri">
        {[
          ['profile', 'Müşteri bilgileri'], ['edit', 'Düzenle / Talep ekle'],
          ['offers', 'Sunulan mülkler'], ['tracking', 'Görüşmeler ve satış'],
          ['preferences', 'Danışman, izinler ve belgeler'],
        ].map(([key, label]) => (
          <Link key={key} href={`/customers/details?id=${customer.id}&section=${key}`}
            className={`btn btn-sm ${section === key ? 'btn-primary' : 'btn-outline-secondary'}`}
            aria-current={section === key ? 'page' : undefined}>{label}</Link>
        ))}
      </nav>
      {section === 'edit' && editor}
      {section === 'offers' && <CustomerPropertyOffers customerId={customer.id} customerName={customer.adSoyad} />}
      {section === 'tracking' && <><SalesWorkspace customerId={customer.id} compact /><MeetingTimeline customerId={customer.id} customerName={customer.adSoyad} /></>}
      {section === 'preferences' && <><CustomerAdvisor customerId={customer.id} /><CustomerPreferences customerId={customer.id} /></>}
      {section === 'profile' && <>
      <Row>
        <Col xl={8} lg={12}>
          {/* İletişim */}
          <Card className="border-0 shadow-sm mb-3">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:phone-calling-rounded-bold" className="me-2 text-primary" />
                İletişim
              </CardTitle>
            </CardHeader>
            <CardBody className="py-3">
              <Row>
                <Col md={6}>
                  <InfoRow label="Telefon" value={customer.telefon} />
                  <InfoRow label="Telefon 2" value={customer.telefon2} />
                </Col>
                <Col md={6}>
                  <InfoRow label="E-posta" value={customer.email} />
                </Col>
              </Row>
            </CardBody>
          </Card>

          {/* Konum */}
          <Card className="border-0 shadow-sm mb-3">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:map-point-bold" className="me-2 text-primary" />
                Konum
              </CardTitle>
            </CardHeader>
            <CardBody className="py-3">
              {[customer.ulke, customer.sehir, customer.ilce, customer.mahalle].some(Boolean) && (
                <InfoRow
                  label="Bölge"
                  value={[customer.ulke, customer.sehir, customer.ilce, customer.mahalle]
                    .filter(Boolean)
                    .join(', ')}
                />
              )}
              {customer.adres && <InfoRow label="Adres" value={customer.adres} />}
              {![customer.ulke, customer.sehir, customer.ilce, customer.mahalle].some(Boolean) && !customer.adres && (
                <p className="text-muted small mb-0">Konum bilgisi yok.</p>
              )}
            </CardBody>
          </Card>

          {/* Talepler */}
          <Card className="border-0 shadow-sm mb-3">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:clipboard-list-bold" className="me-2 text-primary" />
                Talepler {taleplerList.length > 0 && `(${taleplerList.length})`}
              </CardTitle>
            </CardHeader>
            <CardBody className="py-3">
              {taleplerList.length === 0 ? (
                <p className="text-muted small mb-0">Kayıtlı talep yok.</p>
              ) : (
                taleplerList.map((t, i) => <TalepCard key={i} t={t} index={i} />)
              )}
            </CardBody>
          </Card>

          {/* Timeline */}
          {timelineList.length > 0 && (
            <Card className="border-0 shadow-sm mb-3">
              <CardHeader className="bg-transparent border-bottom py-2">
                <CardTitle as="h6" className="mb-0 fw-semibold">
                  <IconifyIcon icon="solar:history-bold" className="me-2 text-primary" />
                  Zaman çizelgesi
                </CardTitle>
              </CardHeader>
              <CardBody className="py-3">
                <ul className="list-unstyled mb-0">
                  {timelineList
                    .slice()
                    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
                    .map((e, i) => (
                      <li key={i} className="border-start border-2 border-primary ps-3 pb-2 mb-2">
                        <span className="text-muted small">
                          {e.date && `${e.date} • `}
                          {e.time && `${e.time} — `}
                        </span>
                        {e.text}
                      </li>
                    ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </Col>

        <Col xl={4} lg={12}>
          {/* Bütçe & Kaynak */}
          <Card className="border-0 shadow-sm mb-3">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:wallet-money-bold" className="me-2 text-primary" />
                Bütçe & Kaynak
              </CardTitle>
            </CardHeader>
            <CardBody className="py-3">
              <InfoRow
                label="Bütçe aralığı"
                value={
                  [customer.aralikMin, customer.aralikMax].filter(Boolean).join(' - ') || undefined
                }
              />
              <InfoRow label="Kaynak" value={customer.kaynak} />
              {!customer.aralikMin && !customer.aralikMax && !customer.kaynak && (
                <p className="text-muted small mb-0">Bilgi yok.</p>
              )}
            </CardBody>
          </Card>

          {/* Notlar */}
          <Card className="border-0 shadow-sm mb-3">
            <CardHeader className="bg-transparent border-bottom py-2">
              <CardTitle as="h6" className="mb-0 fw-semibold">
                <IconifyIcon icon="solar:notes-bold" className="me-2 text-primary" />
                Notlar
              </CardTitle>
            </CardHeader>
            <CardBody className="py-3">
              <InfoRow label="Etiketler" value={customer.etiketler} />
              <InfoRow label="İstemez (sevmez)" value={customer.sevmez} />
              <InfoRow label="Özel not" value={customer.ozelNot} />
              {!customer.etiketler && !customer.sevmez && !customer.ozelNot && (
                <p className="text-muted small mb-0">Not yok.</p>
              )}
            </CardBody>
          </Card>

          {/* Firma bilgileri */}
          {(customer.tcNo || customer.vergiNo || customer.vergiDairesi) && (
            <Card className="border-0 shadow-sm mb-3">
              <CardHeader className="bg-transparent border-bottom py-2">
                <CardTitle as="h6" className="mb-0 fw-semibold">
                  <IconifyIcon icon="solar:building-bold" className="me-2 text-primary" />
                  Kimlik ve vergi bilgileri
                </CardTitle>
              </CardHeader>
              <CardBody className="py-3">
                <InfoRow label="TC No" value={customer.tcNo} />
                <InfoRow label="Vergi no" value={customer.vergiNo} />
                <InfoRow label="Vergi dairesi" value={customer.vergiDairesi} />
              </CardBody>
            </Card>
          )}
        </Col>
      </Row>
      </>}
    </>
  )
}
