'use client'

import type { UseFormRegister } from 'react-hook-form'
import { Card, CardBody, CardHeader, CardTitle, Col, Row } from 'react-bootstrap'
import {
  ACCESSIBILITY_FEATURES,
  EXTERIOR_FEATURES,
  FACADES,
  INTERIOR_FEATURES,
  LAND_DEED_STATUSES,
  NEIGHBORHOOD_FEATURES,
  VIEWS,
  ZONING_STATUSES,
  type CategoryKey,
} from '@/lib/property-taxonomy'

const toId = (value: string) => value.replace(/\s+/g, '-').replace(/[^A-Za-z0-9_-]/g, '')

const INDUSTRIAL_TYPES = ['Fabrika', 'Depo', 'Atolye', 'Imalathane']
const LAND_INFRA = ['Elektrik', 'Su', 'Doğalgaz', 'Kanalizasyon', 'Telefon / İnternet', 'Yolu Açık', 'Sulama Suyu', 'Kuyu']
const INDUSTRIAL_FEATURES = ['Vinç', 'Yükleme Rampası', 'Tır Girişi', 'OSB İçinde', 'Trafo', 'İdari Bina', 'Yemekhane', 'Yangın Sistemi']

/* Check lists flow into as many columns as fit, so a long list stays short on screen. */
function CheckGroup({ title, name, items, register }: { title: string; name: string; items: readonly string[]; register: UseFormRegister<any> }) {
  return (
    <div className="mb-3">
      <div className="text-primary fw-semibold mb-2">{title}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(185px, 1fr))', gap: '2px 12px' }}>
        {items.map((x) => (
          <div className="form-check" key={x}>
            <input className="form-check-input" type="checkbox" id={`${name}-${toId(x)}`} value={x} {...register(name)} />
            <label className="form-check-label" htmlFor={`${name}-${toId(x)}`}>
              {x}
            </label>
          </div>
        ))}
      </div>
    </div>
  )
}

function Text({ label, name, register, placeholder, lg = 3 }: { label: string; name: string; register: UseFormRegister<any>; placeholder?: string; lg?: number }) {
  return (
    <Col lg={lg} md={6}>
      <label className="form-label" htmlFor={`f-${name}`}>
        {label}
      </label>
      <input id={`f-${name}`} className="form-control" placeholder={placeholder} {...register(name)} />
    </Col>
  )
}

function Select({ label, name, register, options, lg = 3 }: { label: string; name: string; register: UseFormRegister<any>; options: readonly string[]; lg?: number }) {
  return (
    <Col lg={lg} md={6}>
      <label className="form-label" htmlFor={`f-${name}`}>
        {label}
      </label>
      <select id={`f-${name}`} className="form-select" {...register(name)}>
        <option value="">Seçiniz</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </Col>
  )
}

/** Feature check lists plus the fields that only apply to one kind of property. */
export default function PropertyDetailFields({
  register,
  category,
  propertyType,
}: {
  register: UseFormRegister<any>
  category: CategoryKey | null
  propertyType: string
}) {
  const isLand = category === 'Arsa'
  const isCommercial = category === 'Ticari' || category === 'Turistik'
  const isIndustrial = INDUSTRIAL_TYPES.includes(propertyType)

  return (
    <>
      {isLand && (
        <Card>
          <CardHeader>
            <CardTitle as="h4">Arsa / Tarla Bilgileri</CardTitle>
          </CardHeader>
          <CardBody>
            <Row className="g-3">
              <Select label="İmar durumu" name="zoningStatus" register={register} options={ZONING_STATUSES} />
              <Select label="Tapu durumu" name="landDeedStatus" register={register} options={LAND_DEED_STATUSES} />
              <Text label="Emsal (KAKS)" name="kaks" register={register} placeholder="Örn: 1.50" />
              <Text label="TAKS" name="taks" register={register} placeholder="Örn: 0.30" />
              <Text label="Gabari / kat izni" name="gabari" register={register} placeholder="Örn: 12.50 m / 4 kat" />
              <Text label="Yola cephe (m)" name="roadFrontage" register={register} placeholder="Örn: 25" />
              <Text label="m² birim fiyatı" name="pricePerSqm" register={register} placeholder="Örn: 8.500" />
              <Select label="Kat karşılığı" name="katKarsiligi" register={register} options={['Evet', 'Hayır']} />
              <Col lg={12}>
                <CheckGroup title="Altyapı" name="featuresLand" items={LAND_INFRA} register={register} />
              </Col>
            </Row>
          </CardBody>
        </Card>
      )}

      {isCommercial && (
        <Card>
          <CardHeader>
            <CardTitle as="h4">{category === 'Turistik' ? 'Tesis Bilgileri' : 'İş Yeri Bilgileri'}</CardTitle>
          </CardHeader>
          <CardBody>
            <Row className="g-3">
              <Text label="Cephe genişliği (m)" name="frontageWidth" register={register} placeholder="Örn: 8" />
              <Text label="Tavan yüksekliği (m)" name="ceilingHeight" register={register} placeholder="Örn: 4.5" />
              <Text label="Depo alanı (m²)" name="storageArea" register={register} />
              <Text label="Bölüm / oda sayısı" name="sectionCount" register={register} />
              <Text label="Aylık kira getirisi" name="monthlyRentIncome" register={register} placeholder="Kiracılıysa" />
              <Text label="Devir bedeli" name="transferFee" register={register} placeholder="Devren ise" />
              {category === 'Turistik' && <Text label="Oda / yatak kapasitesi" name="roomCapacity" register={register} placeholder="Örn: 40 oda / 90 yatak" />}
              {category === 'Turistik' && <Select label="Tesis belgesi" name="tourismLicense" register={register} options={['Turizm İşletme Belgeli', 'Belediye Belgeli', 'Belgesiz']} />}
              {isIndustrial && (
                <>
                  <Text label="Kapalı alan (m²)" name="closedArea" register={register} />
                  <Text label="Açık alan (m²)" name="openArea" register={register} />
                  <Text label="Elektrik gücü (kVA)" name="powerKva" register={register} />
                  <Text label="Zemin taşıma (ton/m²)" name="floorLoad" register={register} />
                  <Col lg={12}>
                    <CheckGroup title="Sanayi özellikleri" name="featuresIndustrial" items={INDUSTRIAL_FEATURES} register={register} />
                  </Col>
                </>
              )}
            </Row>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle as={'h4'}>Detaylı Özellikler</CardTitle>
        </CardHeader>
        <CardBody>
          <CheckGroup title="Cephe" name="featuresFacade" items={FACADES} register={register} />
          <CheckGroup title="Manzara" name="featuresView" items={VIEWS} register={register} />
          {!isLand && <CheckGroup title="İç Özellikler" name="featuresInterior" items={INTERIOR_FEATURES} register={register} />}
          {!isLand && <CheckGroup title="Dış Özellikler" name="featuresExterior" items={EXTERIOR_FEATURES} register={register} />}
          <CheckGroup title="Muhit" name="featuresNeighborhood" items={NEIGHBORHOOD_FEATURES} register={register} />
          {!isLand && <CheckGroup title="Engelli Uygunluk" name="featuresAccessibility" items={ACCESSIBILITY_FEATURES} register={register} />}
        </CardBody>
      </Card>
    </>
  )
}
