'use client'

import dynamic from 'next/dynamic'
import { Card, CardBody, Table, Badge, Form, Row, Col, OverlayTrigger, Tooltip } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

const ReactApexChart = dynamic(() => import('react-apexcharts'), { ssr: false })

/** Demo amaçlı örnek konum geçmişi (telefon uygulaması aktif olunca gerçek veri gelecek) */
const MOCK_HISTORY = [
  {
    id: '1',
    personel: 'Ahmet Yılmaz',
    tarih: '2025-02-10',
    saat: '14:32',
    cihaz: 'iPhone 14 Pro',
    konum: 'Kadıköy, Caferağa Mah. Moda Cad. No: 42',
    enlem: 40.9876,
    boylam: 29.0234,
    duraklama: '18 dk',
    aksiyon: 'Saha kontrolü başlattı',
    aksiyonTip: 'inspection',
  },
  {
    id: '2',
    personel: 'Mehmet Kaya',
    tarih: '2025-02-10',
    saat: '13:15',
    cihaz: 'Samsung Galaxy S23',
    konum: 'Beşiktaş, Levent Mah. Nispetiye Cad.',
    enlem: 41.0821,
    boylam: 29.0152,
    duraklama: '45 dk',
    aksiyon: 'Bu konumda durakladı – müşteri görüşmesi',
    aksiyonTip: 'idle',
  },
  {
    id: '3',
    personel: 'Ayşe Demir',
    tarih: '2025-02-10',
    saat: '11:48',
    cihaz: 'iPhone 13',
    konum: 'Üsküdar, Acıbadem Mah. Atatürk Cad.',
    enlem: 41.0023,
    boylam: 29.0345,
    duraklama: '8 dk',
    aksiyon: 'Fotoğraf yükledi (bina girişi)',
    aksiyonTip: 'photo',
  },
  {
    id: '4',
    personel: 'Ahmet Yılmaz',
    tarih: '2025-02-09',
    saat: '16:20',
    cihaz: 'iPhone 14 Pro',
    konum: 'Ataşehir, Kayışdağı Cad. No: 88',
    enlem: 40.9922,
    boylam: 29.1123,
    duraklama: '22 dk',
    aksiyon: 'Saha kontrolü tamamladı',
    aksiyonTip: 'completed',
  },
  {
    id: '5',
    personel: 'Mehmet Kaya',
    tarih: '2025-02-09',
    saat: '10:05',
    cihaz: 'Samsung Galaxy S23',
    konum: 'Maltepe, Cevizli Mah. Bağdat Cad.',
    enlem: 40.9456,
    boylam: 29.1678,
    duraklama: '5 dk',
    aksiyon: 'Konum paylaştı – ilan görüntüleme',
    aksiyonTip: 'location',
  },
  {
    id: '6',
    personel: 'Ayşe Demir',
    tarih: '2025-02-08',
    saat: '15:40',
    cihaz: 'iPhone 13',
    konum: 'Kartal, Soğanlık Yeni Mah. E-5 Yanı',
    enlem: 40.9012,
    boylam: 29.1890,
    duraklama: '35 dk',
    aksiyon: 'Bu konumda durakladı',
    aksiyonTip: 'idle',
  },
]

const aksiyonVariant: Record<string, string> = {
  inspection: 'primary',
  idle: 'secondary',
  photo: 'info',
  completed: 'success',
  location: 'warning',
}

/** Demo: personel bazında konum sayısı (grafik) */
const chartOptions = {
  chart: { type: 'bar' as const, toolbar: { show: false } },
  plotOptions: { bar: { horizontal: false, columnWidth: '55%', borderRadius: 4 } },
  dataLabels: { enabled: false },
  xaxis: { categories: ['Ahmet Yılmaz', 'Mehmet Kaya', 'Ayşe Demir'] },
  yaxis: { title: { text: 'Konum kayıt sayısı' } },
  colors: ['#405189'],
  fill: { opacity: 1 },
  legend: { show: false },
}
const chartSeries = [{ name: 'Konum', data: [2, 2, 2] }]

export default function PersonelKonumView() {
  return (
    <>
      <div className="alert alert-info d-flex align-items-start mb-3" role="alert">
        <IconifyIcon icon="solar:info-circle-bold" className="fs-24 me-2 flex-shrink-0" />
        <div>
          <strong>Telefon uygulaması entegrasyonu</strong>
          <p className="mb-0 mt-1 small">
            Personel konum geçmişi, mobil uygulama aktif edildiğinde burada gerçek verilerle listelenecektir.
            Şu an aşağıdaki tablo <strong>örnek / demo</strong> amaçlıdır: personel adı, tarih/saat, cihaz, konum,
            duraklama süresi ve yapılan işlem örnek olarak gösterilmektedir.
          </p>
        </div>
      </div>

      <Card className="mb-3">
        <CardBody>
          <h5 className="card-title mb-3">Filtreler</h5>
          <Row className="g-2">
            <Col md={4}>
              <Form.Group>
                <Form.Label className="small">Personel</Form.Label>
                <OverlayTrigger
                  placement="top"
                  overlay={
                    <Tooltip id="filter-personel">
                      Telefon uygulaması aktif olunca personel listesi yüklenecek
                    </Tooltip>
                  }
                >
                  <Form.Select size="sm" disabled>
                    <option>Tüm personel (demo)</option>
                  </Form.Select>
                </OverlayTrigger>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="small">Başlangıç tarihi</Form.Label>
                <Form.Control type="date" size="sm" disabled />
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group>
                <Form.Label className="small">Bitiş tarihi</Form.Label>
                <Form.Control type="date" size="sm" disabled />
              </Form.Group>
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <OverlayTrigger
                placement="top"
                overlay={<Tooltip id="filter-apply">Uygulama aktif olunca filtreler kullanılacak</Tooltip>}
              >
                <span className="d-inline-block">
                  <IconifyIcon icon="solar:filter-bold" className="me-1" />
                  <span className="small text-muted">Filtrele</span>
                </span>
              </OverlayTrigger>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h5 className="card-title mb-0">Konum geçmişi</h5>
            <span className="text-muted small">
              <IconifyIcon icon="solar:map-point-wave-bold" className="me-1" />
              Son hareketler (örnek veri)
            </span>
          </div>
          <div className="table-responsive">
            <Table hover className="table-centered mb-0">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Tarih / Saat</th>
                  <th>Cihaz</th>
                  <th>Konum</th>
                  <th>Duraklama</th>
                  <th>Durum / Aksiyon</th>
                </tr>
              </thead>
              <tbody>
                {MOCK_HISTORY.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="fw-medium">{row.personel}</span>
                    </td>
                    <td>
                      <span className="text-muted">{row.tarih}</span>
                      <br />
                      <small className="text-dark">{row.saat}</small>
                    </td>
                    <td>
                      <small>{row.cihaz}</small>
                    </td>
                    <td>
                      <span className="d-inline-block" style={{ maxWidth: 220 }}>
                        {row.konum}
                      </span>
                      <br />
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${row.enlem}&mlon=${row.boylam}#map=17/${row.enlem}/${row.boylam}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="small"
                      >
                        Haritada göster
                      </a>
                    </td>
                    <td>
                      <Badge bg="light" text="dark">
                        {row.duraklama}
                      </Badge>
                      <br />
                      <small className="text-muted">bu konumda kaldı</small>
                    </td>
                    <td>
                      <Badge bg={aksiyonVariant[row.aksiyonTip] ?? 'secondary'}>
                        {row.aksiyon}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Card className="mt-3">
        <CardBody>
          <h6 className="mb-3">
            <IconifyIcon icon="solar:graph-up-bold" className="me-1" />
            Personel bazında konum geçmişi (grafik – demo)
          </h6>
          <div style={{ minHeight: 280 }}>
            <ReactApexChart
              options={chartOptions}
              series={chartSeries}
              type="bar"
              height={280}
              className="apex-charts"
            />
          </div>
          <p className="text-muted small mt-2 mb-0">
            Uygulama aktif olunca son 7/30 gün konum sayıları bu grafikte gösterilecektir.
          </p>
        </CardBody>
      </Card>

      <Card className="mt-3">
        <CardBody>
          <h6 className="mb-2">
            <IconifyIcon icon="solar:graph-up-bold" className="me-1" />
            Özet (demo)
          </h6>
          <Row>
            <Col md={4}>
              <div className="border rounded p-3 text-center">
                <div className="text-muted small">Bugün konum güncellemesi</div>
                <div className="fs-4 fw-bold text-primary">3 personel</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="border rounded p-3 text-center">
                <div className="text-muted small">Son 7 günde toplam kayıt</div>
                <div className="fs-4 fw-bold text-success">24 konum</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="border rounded p-3 text-center">
                <div className="text-muted small">Ort. duraklama süresi</div>
                <div className="fs-4 fw-bold text-info">~22 dk</div>
              </div>
            </Col>
          </Row>
          <p className="text-muted small mt-2 mb-0">
            Telefon uygulaması bağlandığında bu alanlar gerçek verilerle güncellenecektir.
          </p>
        </CardBody>
      </Card>
    </>
  )
}
