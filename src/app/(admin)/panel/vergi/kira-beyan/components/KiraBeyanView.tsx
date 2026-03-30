'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import KiraBeyanForm from './KiraBeyanForm'
import KiraBeyanDetayModal from './KiraBeyanDetayModal'

const USUL: Record<string, string> = { GOTURU: 'Götürü usul', GERCek: 'Gerçek usul' }
const DURUM: Record<string, string> = {
  OLUSTURULDU: 'Oluşturuldu',
  ODENDI: 'Ödendi',
  GECIKMIS: 'Gecikmiş',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n)
}

const currentYear = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 12 }, (_, i) => currentYear - 5 + i)

type Row = {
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
  kasaBakiye?: number
  property: { id: string; title: string; address: string | null; city: string | null }
}

export default function KiraBeyanView() {
  const [list, setList] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [beyanYili, setBeyanYili] = useState<string>('')
  const [usul, setUsul] = useState<string>('')
  const [durum, setDurum] = useState<string>('')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)

  const fetchList = () => {
    setLoading(true)
    let url = '/api/vergi/kira-beyan?'
    if (beyanYili) url += `beyanYili=${beyanYili}&`
    if (usul) url += `usul=${encodeURIComponent(usul)}&`
    if (durum) url += `durum=${encodeURIComponent(durum)}&`
    fetch(url)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchList() }, [beyanYili, usul, durum])
  useEffect(() => { fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : [])) }, [])

  const onSuccess = () => {
    setShowForm(false)
    setEditId(null)
    fetchList()
  }
  const onDetayClose = () => {
    setDetayId(null)
    fetchList()
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-2">
            Kira gelirlerine ilişkin yıllık gelir vergisi beyan süreçleri. Beyanı yapılmış taşınmazlar, götürü/gerçek usul matrah ve vergi, tahakkuk ve ödeme tek ekranda takip edilir.
          </p>
          <div className="d-flex flex-wrap gap-2 align-items-end">
            <Form.Group className="mb-0">
              <Form.Label className="small">Beyan yılı</Form.Label>
              <Form.Select value={beyanYili} onChange={(e) => setBeyanYili(e.target.value)} style={{ minWidth: 100 }}>
                <option value="">Tümü</option>
                {YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Usul</Form.Label>
              <Form.Select value={usul} onChange={(e) => setUsul(e.target.value)} style={{ minWidth: 140 }}>
                <option value="">Tümü</option>
                {Object.entries(USUL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Tahakkuk durumu</Form.Label>
              <Form.Select value={durum} onChange={(e) => setDurum(e.target.value)} style={{ minWidth: 130 }}>
                <option value="">Tümü</option>
                {Object.entries(DURUM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Button variant="primary" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Kira Geliri Beyanı</Button>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Taşınmaz</th>
                    <th>Beyan yılı</th>
                    <th>Usul</th>
                    <th className="text-end">Matrah</th>
                    <th className="text-end">Hesaplanan vergi</th>
                    <th>Tahakkuk tarihi</th>
                    <th>Ödeme tarihi</th>
                    <th>Durum</th>
                    <th className="text-end">Kasa bakiye</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.property?.title ?? '—'}</td>
                      <td>{r.beyanYili}</td>
                      <td>{USUL[r.usul] ?? r.usul}</td>
                      <td className="text-end">{formatMoney(r.matrah)}</td>
                      <td className="text-end">{formatMoney(r.hesaplananVergi)}</td>
                      <td>{r.tahakkukTarihi ? new Date(r.tahakkukTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{r.odemeTarihi ? new Date(r.odemeTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge bg={r.durum === 'ODENDI' ? 'success' : r.durum === 'GECIKMIS' ? 'danger' : 'secondary'}>
                          {DURUM[r.durum] ?? r.durum}
                        </Badge>
                      </td>
                      <td className="text-end">{r.kasaBakiye != null && r.kasaBakiye !== 0 ? formatMoney(r.kasaBakiye) : '—'}</td>
                      <td>
                        <Button size="sm" variant="outline-primary" className="me-1" onClick={() => setDetayId(r.id)}>Kasa</Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => { setEditId(r.id); setShowForm(true) }}>Düzenle</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && list.length === 0 && (
            <p className="text-muted p-3 mb-0">Kayıt yok. &quot;Yeni Kira Geliri Beyanı&quot; ile ekleyin.</p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Kira geliri beyanı düzenle' : 'Yeni kira geliri beyanı'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <KiraBeyanForm
            properties={properties}
            editId={editId}
            onSuccess={onSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
          />
        </Modal.Body>
      </Modal>

      {detayId && <KiraBeyanDetayModal kiraBeyanId={detayId} onClose={onDetayClose} />}
    </>
  )
}
