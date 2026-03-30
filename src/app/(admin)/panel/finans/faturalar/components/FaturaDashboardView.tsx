'use client'

import { useEffect, useState } from 'react'
import { Card, Row, Col, Button } from 'react-bootstrap'

type Summary = {
  openSatisCount: number
  openSatisTutar: number
  openAlisCount: number
  openAlisTutar: number
  vadesiGecenAlacak: number
  vadesiGecenBorç: number
  buAySatisKdv: number
  buAyAlisKdv: number
  buAyTahsilEdilen: number
  buAyTahsilEdilecek: number
}

type Props = { onNavigateToFaturaListe?: () => void; onNavigateToMakbuz?: () => void }

export default function FaturaDashboardView({ onNavigateToFaturaListe, onNavigateToMakbuz }: Props) {
  const [data, setData] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/finans/invoices/summary')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false))
  }, [])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  const s = data || {
    openSatisCount: 0, openSatisTutar: 0, openAlisCount: 0, openAlisTutar: 0,
    vadesiGecenAlacak: 0, vadesiGecenBorç: 0, buAySatisKdv: 0, buAyAlisKdv: 0,
    buAyTahsilEdilen: 0, buAyTahsilEdilecek: 0,
  }

  return (
    <>
      <Row>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Açık Satış Faturası</p>
              <h6 className="mb-0">{loading ? '...' : `${s.openSatisCount} adet`}</h6>
              <small className="text-muted">{loading ? '' : formatMoney(s.openSatisTutar)}</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Açık Alış Faturası</p>
              <h6 className="mb-0">{loading ? '...' : `${s.openAlisCount} adet`}</h6>
              <small className="text-muted">{loading ? '' : formatMoney(s.openAlisTutar)}</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Vadesi Geçen Alacak</p>
              <h6 className="mb-0">{loading ? '...' : formatMoney(s.vadesiGecenAlacak)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Vadesi Geçen Borç</p>
              <h6 className="mb-0">{loading ? '...' : formatMoney(s.vadesiGecenBorç)}</h6>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Bu Ay KDV (Satış / Alış)</p>
              <h6 className="mb-0">{loading ? '...' : formatMoney(s.buAySatisKdv)}</h6>
              <small className="text-muted">{loading ? '' : formatMoney(s.buAyAlisKdv) + ' alış'}</small>
            </Card.Body>
          </Card>
        </Col>
        <Col xl={2} md={4} className="col-6">
          <Card className="card-animate">
            <Card.Body>
              <p className="text-muted mb-1">Tahsil Edilen / Edilecek (bu ay)</p>
              <h6 className="mb-0">{loading ? '...' : formatMoney(s.buAyTahsilEdilen)}</h6>
              <small className="text-muted">{loading ? '' : formatMoney(s.buAyTahsilEdilecek) + ' edilecek'}</small>
            </Card.Body>
          </Card>
        </Col>
      </Row>
      <div className="mt-3">
        {onNavigateToFaturaListe && (
          <Button variant="outline-primary" size="sm" className="me-2" onClick={onNavigateToFaturaListe}>
            Fatura Listesi
          </Button>
        )}
        {onNavigateToMakbuz && (
          <Button variant="outline-secondary" size="sm" onClick={onNavigateToMakbuz}>
            Makbuz Oluştur
          </Button>
        )}
      </div>
    </>
  )
}
