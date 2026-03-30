'use client'

import { useEffect, useState } from 'react'
import { Modal, Row, Col, Card, Form, Table, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n)
}

const BORC_TUR_LABELS: Record<string, string> = {
  'Emlak Vergisi': 'Emlak Vergisi',
  'CTV': 'ÇTV',
  'ImarHarci': 'İmar harcı',
  'RuhsatHarci': 'Ruhsat harcı',
  'YapiDenetim': 'Yapı denetim ücreti',
  'Ceza': 'Ceza',
  'Diger': 'Diğer',
}

type BeyanDetail = {
  id: string
  propertyId: string | null
  customerId: string | null
  binaNumarataj: string | null
  ekbSinifi: string | null
  ekbBelgeNo: string | null
  beyanTuru: string
  durum: string
  belediyeAdi: string | null
  sicilNo: string | null
  beyanBedeli: number | null
  beyanTarihi: string
  hatirlatmaTarihi: string | null
  muhatapAdi: string | null
  yetkiAlindi: boolean
  iletisimLoglari: string | null
  adminNotu: string | null
  property: { id: string; title: string; address: string | null } | null
  customer: { id: string; adSoyad: string; firmaAdi: string | null; telefon: string; email: string } | null
  debts: { id: string; tur: string; turAciklama?: string | null; tutar: number; sonOdemeTarihi: string | null; odendi: boolean; makbuzPath: string | null }[]
  kasaHareketleri: { id: string; hareket: string; tutar: number; tarih: string; aciklama: string | null }[]
}

type Props = { beyanId: string; onClose: () => void }

export default function BeyanDetayModal({ beyanId, onClose }: Props) {
  const [detail, setDetail] = useState<BeyanDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [kasaHareket, setKasaHareket] = useState<'IN' | 'OUT'>('IN')
  const [kasaTutar, setKasaTutar] = useState('')
  const [kasaTarih, setKasaTarih] = useState(new Date().toISOString().slice(0, 10))
  const [kasaAciklama, setKasaAciklama] = useState('')
  const [addingKasa, setAddingKasa] = useState(false)

  const load = () => {
    setLoading(true)
    fetch(`/api/vergi/beyan/${beyanId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [beyanId])

  const addKasa = () => {
    const tutar = Number(kasaTutar)
    if (!tutar || tutar <= 0) { toast.warning('Tutar girin'); return }
    setAddingKasa(true)
    fetch(`/api/vergi/beyan/${beyanId}/kasa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hareket: kasaHareket, tutar, tarih: kasaTarih, aciklama: kasaAciklama || undefined }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Kasa hareketi eklendi.')
        setKasaTutar('')
        setKasaAciklama('')
        load()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setAddingKasa(false))
  }

  if (loading && !detail) return <Modal show onHide={onClose} size="xl"><Modal.Body>Yükleniyor...</Modal.Body></Modal>
  if (!detail) return <Modal show onHide={onClose} size="xl"><Modal.Body>Beyan bulunamadı.</Modal.Body></Modal>

  const kasaGelen = detail.kasaHareketleri.filter((k) => k.hareket === 'IN').reduce((s, k) => s + Number(k.tutar), 0)
  const kasaGiden = detail.kasaHareketleri.filter((k) => k.hareket === 'OUT').reduce((s, k) => s + Number(k.tutar), 0)
  const bakiye = kasaGelen - kasaGiden

  const debtTurLabel = (d: { tur: string; turAciklama?: string | null }) =>
    d.tur === 'Diger' && d.turAciklama ? `Diğer: ${d.turAciklama}` : (BORC_TUR_LABELS[d.tur] ?? d.tur)

  return (
    <Modal show size="xl" onHide={onClose} scrollable>
      <Modal.Header closeButton><Modal.Title>Beyan detayı</Modal.Title></Modal.Header>
      <Modal.Body>
        <Row className="g-2 mb-3">
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Mülk:</strong> {detail.property?.title ?? '—'}</Card.Body></Card></Col>
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Malik:</strong> {detail.customer ? (detail.customer.firmaAdi || detail.customer.adSoyad) : '—'}</Card.Body></Card></Col>
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Beyan bedeli:</strong> {detail.beyanBedeli != null ? formatMoney(detail.beyanBedeli) : '—'}</Card.Body></Card></Col>
        </Row>

        <Card className="mb-3">
          <Card.Header><strong>Vergi borçları / Taksitler</strong></Card.Header>
          <Card.Body className="p-0">
            {detail.debts.length === 0 ? <p className="text-muted p-2 mb-0">Borç kaydı yok.</p> : (
              <Table size="sm" className="mb-0">
                <thead><tr><th>Tür</th><th>Tutar</th><th>Son ödeme</th><th>Ödendi</th><th>Makbuz</th></tr></thead>
                <tbody>
                  {detail.debts.map((d) => (
                    <tr key={d.id}>
                      <td>{debtTurLabel(d)}</td>
                      <td>{formatMoney(d.tutar)}</td>
                      <td>{d.sonOdemeTarihi ? new Date(d.sonOdemeTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{d.odendi ? 'Evet' : 'Hayır'}</td>
                      <td>{d.makbuzPath ? <a href={d.makbuzPath} target="_blank" rel="noopener noreferrer">Görüntüle</a> : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Card.Body>
        </Card>

        <Card className="mb-3 border-primary">
          <Card.Header className="bg-light"><strong>Kasa</strong> — Bu beyana ait para hareketleri (gelen / giden)</Card.Header>
          <Card.Body>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Card className="mb-0 border-success">
                  <Card.Body className="py-2">
                    <span className="small text-muted">Gelen (aldığımız para)</span>
                    <div className="fw-bold text-success">{formatMoney(kasaGelen)}</div>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="mb-0 border-danger">
                  <Card.Body className="py-2">
                    <span className="small text-muted">Giden (ödediğimiz)</span>
                    <div className="fw-bold text-danger">{formatMoney(kasaGiden)}</div>
                  </Card.Body>
                </Card>
              </Col>
              <Col md={4}>
                <Card className="mb-0 border-primary">
                  <Card.Body className="py-2">
                    <span className="small text-muted">Bakiye (bizdeki para)</span>
                    <div className="fw-bold">{formatMoney(bakiye)}</div>
                  </Card.Body>
                </Card>
              </Col>
            </Row>
            <div className="bg-light rounded p-2 small mb-2">
              <strong>Mantık:</strong> Gelen = Firma/kişi bize para verdi. Giden = Biz ödeme yaptık. Bakiye = Gelen − Giden.
            </div>
            <Row className="g-2 align-items-end mb-2">
              <Col md={2}>
                <Form.Label className="small">Hareket</Form.Label>
                <Form.Select value={kasaHareket} onChange={(e) => setKasaHareket(e.target.value as 'IN' | 'OUT')}>
                  <option value="IN">Gelen (aldığımız)</option>
                  <option value="OUT">Giden (ödediğimiz)</option>
                </Form.Select>
              </Col>
              <Col md={2}>
                <Form.Label className="small">Tutar</Form.Label>
                <Form.Control type="number" step={0.01} placeholder="Örn: 50" value={kasaTutar} onChange={(e) => setKasaTutar(e.target.value)} />
              </Col>
              <Col md={2}>
                <Form.Label className="small">Tarih</Form.Label>
                <Form.Control type="date" value={kasaTarih} onChange={(e) => setKasaTarih(e.target.value)} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Açıklama</Form.Label>
                <Form.Control type="text" placeholder="Örn: Ruhsat harcı tahsilatı" value={kasaAciklama} onChange={(e) => setKasaAciklama(e.target.value)} />
              </Col>
              <Col md={2}>
                <Button variant="success" onClick={addKasa} disabled={addingKasa}>+ Kasa hareketi ekle</Button>
              </Col>
            </Row>
            {detail.kasaHareketleri.length > 0 ? (
              <Table size="sm" className="mb-0">
                <thead><tr><th>Hareket</th><th>Tutar</th><th>Tarih</th><th>Açıklama</th></tr></thead>
                <tbody>
                  {detail.kasaHareketleri.map((k) => (
                    <tr key={k.id}>
                      <td>{k.hareket === 'IN' ? 'Gelen' : 'Giden'}</td>
                      <td>{formatMoney(k.tutar)}</td>
                      <td>{new Date(k.tarih).toLocaleDateString('tr-TR')}</td>
                      <td>{k.aciklama || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            ) : (
              <p className="text-muted small mb-0">Henüz kasa hareketi yok. Yukarıdan gelen/giden ekleyebilirsiniz.</p>
            )}
          </Card.Body>
        </Card>

        <Card className="mb-0">
          <Card.Header><strong>I. Notlar</strong></Card.Header>
          <Card.Body>
            {detail.iletisimLoglari && <p className="small"><strong>İletişim logları:</strong><br />{detail.iletisimLoglari}</p>}
            {detail.adminNotu && <p className="small text-danger"><strong>Admin notu:</strong><br />{detail.adminNotu}</p>}
            {!detail.iletisimLoglari && !detail.adminNotu && <p className="text-muted small mb-0">Not yok.</p>}
          </Card.Body>
        </Card>
      </Modal.Body>
      <Modal.Footer><Button variant="outline-secondary" onClick={onClose}>Kapat</Button></Modal.Footer>
    </Modal>
  )
}
