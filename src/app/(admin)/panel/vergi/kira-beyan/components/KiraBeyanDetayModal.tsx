'use client'

import { useEffect, useState } from 'react'
import { Modal, Row, Col, Card, Form, Table, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

const USUL: Record<string, string> = { GOTURU: 'Götürü usul', GERCek: 'Gerçek usul' }
const DURUM: Record<string, string> = { OLUSTURULDU: 'Oluşturuldu', ODENDI: 'Ödendi', GECIKMIS: 'Gecikmiş' }

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n)
}

type Detail = {
  id: string
  propertyId: string
  beyanYili: number
  usul: string
  matrah: number
  hesaplananVergi: number
  tahakkukTarihi: string | null
  odemeTarihi: string | null
  durum: string
  notes: string | null
  property: { id: string; title: string }
  kasaHareketleri: { id: string; hareket: string; tutar: number; tarih: string; aciklama: string | null }[]
}

type Props = { kiraBeyanId: string; onClose: () => void }

export default function KiraBeyanDetayModal({ kiraBeyanId, onClose }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [loading, setLoading] = useState(true)
  const [kasaHareket, setKasaHareket] = useState<'IN' | 'OUT'>('IN')
  const [kasaTutar, setKasaTutar] = useState('')
  const [kasaTarih, setKasaTarih] = useState(new Date().toISOString().slice(0, 10))
  const [kasaAciklama, setKasaAciklama] = useState('')
  const [addingKasa, setAddingKasa] = useState(false)

  const load = () => {
    setLoading(true)
    fetch(`/api/vergi/kira-beyan/${kiraBeyanId}`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setDetail(d) })
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [kiraBeyanId])

  const addKasa = () => {
    const tutar = Number(kasaTutar)
    if (!tutar || tutar <= 0) { toast.warning('Tutar girin'); return }
    setAddingKasa(true)
    fetch(`/api/vergi/kira-beyan/${kiraBeyanId}/kasa`, {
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

  if (loading && !detail) return <Modal show onHide={onClose} size="lg"><Modal.Body>Yükleniyor...</Modal.Body></Modal>
  if (!detail) return <Modal show onHide={onClose} size="lg"><Modal.Body>Kayıt bulunamadı.</Modal.Body></Modal>

  const kasaGelen = detail.kasaHareketleri.filter((k) => k.hareket === 'IN').reduce((s, k) => s + Number(k.tutar), 0)
  const kasaGiden = detail.kasaHareketleri.filter((k) => k.hareket === 'OUT').reduce((s, k) => s + Number(k.tutar), 0)
  const bakiye = kasaGelen - kasaGiden

  return (
    <Modal show size="lg" onHide={onClose} scrollable>
      <Modal.Header closeButton><Modal.Title>Kira geliri beyanı — Kasa</Modal.Title></Modal.Header>
      <Modal.Body>
        <Row className="g-2 mb-3">
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Taşınmaz:</strong> {detail.property?.title ?? '—'}</Card.Body></Card></Col>
          <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Yıl:</strong> {detail.beyanYili}</Card.Body></Card></Col>
          <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Usul:</strong> {USUL[detail.usul] ?? detail.usul}</Card.Body></Card></Col>
          <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Matrah:</strong> {formatMoney(detail.matrah)}</Card.Body></Card></Col>
          <Col md={2}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Vergi:</strong> {formatMoney(detail.hesaplananVergi)}</Card.Body></Card></Col>
        </Row>
        <Row className="g-2 mb-3">
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Tahakkuk:</strong> {detail.tahakkukTarihi ? new Date(detail.tahakkukTarihi).toLocaleDateString('tr-TR') : '—'}</Card.Body></Card></Col>
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Ödeme:</strong> {detail.odemeTarihi ? new Date(detail.odemeTarihi).toLocaleDateString('tr-TR') : '—'}</Card.Body></Card></Col>
          <Col md={4}><Card className="mb-0"><Card.Body className="py-2 small"><strong>Durum:</strong> {DURUM[detail.durum] ?? detail.durum}</Card.Body></Card></Col>
        </Row>

        <Card className="mb-3 border-primary">
          <Card.Header className="bg-light"><strong>Kasa</strong> — Alındı / Verildi (beyan ile aynı mantık)</Card.Header>
          <Card.Body>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Card className="mb-0 border-success"><Card.Body className="py-2"><span className="small text-muted">Gelen (alındı)</span><div className="fw-bold text-success">{formatMoney(kasaGelen)}</div></Card.Body></Card>
              </Col>
              <Col md={4}>
                <Card className="mb-0 border-danger"><Card.Body className="py-2"><span className="small text-muted">Giden (verildi)</span><div className="fw-bold text-danger">{formatMoney(kasaGiden)}</div></Card.Body></Card>
              </Col>
              <Col md={4}>
                <Card className="mb-0 border-primary"><Card.Body className="py-2"><span className="small text-muted">Bakiye</span><div className="fw-bold">{formatMoney(bakiye)}</div></Card.Body></Card>
              </Col>
            </Row>
            <div className="bg-light rounded p-2 small mb-2">Gelen = alındı, Giden = verildi. Bakiye = Gelen − Giden.</div>
            <Row className="g-2 align-items-end mb-2">
              <Col md={2}>
                <Form.Select value={kasaHareket} onChange={(e) => setKasaHareket(e.target.value as 'IN' | 'OUT')}>
                  <option value="IN">Gelen (alındı)</option>
                  <option value="OUT">Giden (verildi)</option>
                </Form.Select>
              </Col>
              <Col md={2}><Form.Control type="number" step={0.01} placeholder="Tutar" value={kasaTutar} onChange={(e) => setKasaTutar(e.target.value)} /></Col>
              <Col md={2}><Form.Control type="date" value={kasaTarih} onChange={(e) => setKasaTarih(e.target.value)} /></Col>
              <Col md={4}><Form.Control type="text" placeholder="Açıklama" value={kasaAciklama} onChange={(e) => setKasaAciklama(e.target.value)} /></Col>
              <Col md={2}><Button variant="success" onClick={addKasa} disabled={addingKasa}>+ Ekle</Button></Col>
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
              <p className="text-muted small mb-0">Henüz kasa hareketi yok.</p>
            )}
          </Card.Body>
        </Card>
        {detail.notes && <p className="small text-muted"><strong>Not:</strong> {detail.notes}</p>}
      </Modal.Body>
      <Modal.Footer><Button variant="outline-secondary" onClick={onClose}>Kapat</Button></Modal.Footer>
    </Modal>
  )
}
