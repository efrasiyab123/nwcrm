'use client'

import { ButtonGroup, Col, Form, Row, ToggleButton } from 'react-bootstrap'

export type RecipientFilters = {
  tip?: string
  durum?: string
  sehir?: string
  ilce?: string
  mahalle?: string
  kaynak?: string
  q?: string
}

type Props = {
  filters: RecipientFilters
  onChange: (next: RecipientFilters) => void
  showSearch?: boolean
}

export default function RecipientSegments({ filters, onChange, showSearch = true }: Props) {
  return (
    <div className="border rounded p-3 mb-3 bg-light-subtle">
      <div className="small fw-semibold mb-2">Müşteri Filtreleri</div>
      <ButtonGroup className="mb-2 flex-wrap">
        {['', 'Musteri', 'Malik', 'Firma'].map((tip) => (
          <ToggleButton
            id={`tip-${tip || 'all'}-${showSearch ? 'modal' : 'main'}`}
            key={tip || 'all'}
            type="radio"
            size="sm"
            variant="outline-primary"
            checked={(filters.tip || '') === tip}
            value={tip}
            onChange={(e) => onChange({ ...filters, tip: e.currentTarget.value || undefined })}
          >
            {tip || 'Tümü'}
          </ToggleButton>
        ))}
      </ButtonGroup>
      <ButtonGroup className="mb-3">
        {['', 'Aktif', 'Pasif'].map((durum) => (
          <ToggleButton
            id={`durum-${durum || 'all'}-${showSearch ? 'modal' : 'main'}`}
            key={durum || 'all'}
            type="radio"
            size="sm"
            variant="outline-secondary"
            checked={(filters.durum || '') === durum}
            value={durum}
            onChange={(e) => onChange({ ...filters, durum: e.currentTarget.value || undefined })}
          >
            {durum || 'Tüm durumlar'}
          </ToggleButton>
        ))}
      </ButtonGroup>
      <Row className="g-2">
        {showSearch && (
          <Col md={12}>
            <Form.Control
              size="sm"
              placeholder="Ad soyad veya telefon ara"
              value={filters.q || ''}
              onChange={(e) => onChange({ ...filters, q: e.target.value || undefined })}
            />
          </Col>
        )}
        <Col md={4}>
          <Form.Control
            size="sm"
            placeholder="Şehir"
            value={filters.sehir || ''}
            onChange={(e) => onChange({ ...filters, sehir: e.target.value || undefined })}
          />
        </Col>
        <Col md={4}>
          <Form.Control
            size="sm"
            placeholder="İlçe"
            value={filters.ilce || ''}
            onChange={(e) => onChange({ ...filters, ilce: e.target.value || undefined })}
          />
        </Col>
        <Col md={4}>
          <Form.Control
            size="sm"
            placeholder="Mahalle"
            value={filters.mahalle || ''}
            onChange={(e) => onChange({ ...filters, mahalle: e.target.value || undefined })}
          />
        </Col>
        <Col md={12}>
          <Form.Control
            size="sm"
            placeholder="Kaynak"
            value={filters.kaynak || ''}
            onChange={(e) => onChange({ ...filters, kaynak: e.target.value || undefined })}
          />
        </Col>
      </Row>
    </div>
  )
}
