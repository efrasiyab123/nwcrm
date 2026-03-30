'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal, Row, Col } from 'react-bootstrap'
import { toast } from 'react-toastify'
import BeyanForm from './BeyanForm'
import BeyanDetayModal from './BeyanDetayModal'

const BEYAN_TURU: Record<string, string> = { Satis: 'Satış', Kira: 'Kira', Diger: 'Diğer' }
const DURUM: Record<string, string> = { Yeni: 'Yeni', Devam: 'Devam', Tamamlandi: 'Tamamlandı', Iptal: 'İptal' }
const KAYIT_STATUSU: Record<string, string> = { Aktif: 'Aktif', Pasif: 'Pasif' }

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 2 }).format(n)
}

type BeyanRow = {
  id: string
  propertyId: string | null
  customerId: string | null
  binaNumarataj: string | null
  ekbBelgeNo: string | null
  beyanTuru: string
  durum: string
  kayitStatusu: string
  belediyeAdi: string | null
  sicilNo: string | null
  beyanBedeli: number | null
  beyanTarihi: string
  gecerlilikTarihi: string | null
  hatirlatmaTarihi: string | null
  muhatapAdi: string | null
  yetkiAlindi: boolean
  kasaBakiye?: number
  property: { id: string; title: string; address: string | null } | null
  customer: { id: string; adSoyad: string; firmaAdi: string | null; telefon: string; email: string } | null
  debts: { id: string; tur: string; tutar: number; sonOdemeTarihi: string | null; odendi: boolean }[]
}

type Ozet = {
  aciliyetCount: number
  buHaftaBorclar: { id: string; tur: string; tutar: number; sonOdemeTarihi: string | null; beyanId: string; propertyTitle: string | null; customerName: string | null }[]
  buHaftaToplam: number
  onumesiYaklasan: { id: string; tur: string; tutar: number; sonOdemeTarihi: string | null; beyanId: string; propertyTitle: string | null; customerName: string | null }[]
}

export default function BeyanView() {
  const [list, setList] = useState<BeyanRow[]>([])
  const [total, setTotal] = useState(0)
  const [ozet, setOzet] = useState<Ozet | null>(null)
  const [loading, setLoading] = useState(true)
  const [propertyId, setPropertyId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [beyanTuru, setBeyanTuru] = useState('')
  const [durum, setDurum] = useState('')
  const [kayitStatusu, setKayitStatusu] = useState('')
  const [search, setSearch] = useState('')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [malikler, setMalikler] = useState<{ id: string; adSoyad: string; firmaAdi: string | null }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)

  const fetchList = () => {
    let url = '/api/vergi/beyan?limit=200&'
    if (propertyId) url += `propertyId=${encodeURIComponent(propertyId)}&`
    if (customerId) url += `customerId=${encodeURIComponent(customerId)}&`
    if (beyanTuru) url += `beyanTuru=${encodeURIComponent(beyanTuru)}&`
    if (durum) url += `durum=${encodeURIComponent(durum)}&`
    if (kayitStatusu) url += `kayitStatusu=${encodeURIComponent(kayitStatusu)}&`
    if (search) url += `search=${encodeURIComponent(search)}&`
    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setList(Array.isArray(d.list) ? d.list : [])
        setTotal(d.total ?? 0)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    setLoading(true)
    fetchList()
  }, [propertyId, customerId, beyanTuru, durum, kayitStatusu, search])

  useEffect(() => {
    fetch('/api/vergi/beyan/ozet').then((r) => r.json()).then((d) => !d.error && setOzet(d))
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/customers').then((r) => r.json()).then((d) => setMalikler(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => {
    setShowForm(false)
    fetchList()
    if (ozet) fetch('/api/vergi/beyan/ozet').then((r) => r.json()).then((d) => !d.error && setOzet(d))
  }

  const onDetailClose = () => {
    setDetailId(null)
    fetchList()
    fetch('/api/vergi/beyan/ozet').then((r) => r.json()).then((d) => !d.error && setOzet(d))
  }

  return (
    <>
      {/* Özet kartları: Aciliyet, Ödemesi yaklaşanlar, Bu hafta ödenmesi gereken */}
      <Row className="g-2 mb-3">
        <Col md={4}>
          <Card className="border-warning mb-0">
            <Card.Body className="py-3">
              <h6 className="text-muted small mb-1">Aciliyet (hatırlatma yaklaşan)</h6>
              <h4 className="mb-0">{ozet?.aciliyetCount ?? 0} beyan</h4>
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="border-info mb-0">
            <Card.Body className="py-3">
              <h6 className="text-muted small mb-1">Ödemesi yaklaşanlar</h6>
              <h4 className="mb-0">{ozet?.onumesiYaklasan?.length ?? 0} borç</h4>
              {ozet?.onumesiYaklasan?.length ? (
                <small className="text-muted">
                  {ozet.onumesiYaklasan.slice(0, 2).map((b) => b.customerName || b.propertyTitle || '—').join(', ')}
                  {ozet.onumesiYaklasan.length > 2 && '...'}
                </small>
              ) : null}
            </Card.Body>
          </Card>
        </Col>
        <Col md={4}>
          <Card className="border-danger mb-0">
            <Card.Body className="py-3">
              <h6 className="text-muted small mb-1">Bu hafta ödenmesi gereken</h6>
              <h4 className="mb-0 text-danger">{formatMoney(ozet?.buHaftaToplam ?? 0)}</h4>
              {ozet?.buHaftaBorclar?.length ? (
                <small className="text-muted">{ozet.buHaftaBorclar.length} kalem</small>
              ) : null}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex flex-wrap gap-2 align-items-end mb-2">
            <Form.Group className="mb-0">
              <Form.Label className="small">İlgili mülk</Form.Label>
              <Form.Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)} style={{ minWidth: 180 }}>
                <option value="">Tümü</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Sistemdeki malik</Form.Label>
              <Form.Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} style={{ minWidth: 200 }}>
                <option value="">Tümü</option>
                {malikler.map((c) => <option key={c.id} value={c.id}>{c.firmaAdi || c.adSoyad}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Beyan türü</Form.Label>
              <Form.Select value={beyanTuru} onChange={(e) => setBeyanTuru(e.target.value)} style={{ minWidth: 120 }}>
                <option value="">Tümü</option>
                {Object.entries(BEYAN_TURU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Durum</Form.Label>
              <Form.Select value={durum} onChange={(e) => setDurum(e.target.value)} style={{ minWidth: 120 }}>
                <option value="">Tümü</option>
                {Object.entries(DURUM).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Kayıt statüsü</Form.Label>
              <Form.Select value={kayitStatusu} onChange={(e) => setKayitStatusu(e.target.value)} style={{ minWidth: 100 }}>
                <option value="">Tümü</option>
                {Object.entries(KAYIT_STATUSU).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Arama</Form.Label>
              <Form.Control
                type="text"
                placeholder="No, belediye, sicil, muhatap, mülk, malik..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ minWidth: 220 }}
              />
            </Form.Group>
            <Button variant="primary" onClick={() => setShowForm(true)}>+ Yeni Beyan Ekle</Button>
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
                    <th>Mülk</th>
                    <th>Malik</th>
                    <th>Numarataj</th>
                    <th>Beyan türü</th>
                    <th>Durum</th>
                    <th>Belediye</th>
                    <th>Sicil no</th>
                    <th className="text-end">Bedel</th>
                    <th>Beyan tarihi</th>
                    <th>Geçerlilik</th>
                    <th>Hatırlatma</th>
                    <th>Muhatap</th>
                    <th>Yetki</th>
                    <th className="text-end">Borç (ödenmemiş)</th>
                    <th className="text-end">Kasa bakiye</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => {
                    const openDebt = r.debts.filter((d) => !d.odendi).reduce((s, d) => s + d.tutar, 0)
                    const kasa = r.kasaBakiye ?? 0
                    return (
                      <tr key={r.id}>
                        <td>{r.property?.title ?? '—'}</td>
                        <td>{r.customer ? (r.customer.firmaAdi || r.customer.adSoyad) : '—'}</td>
                        <td>{r.binaNumarataj || '—'}</td>
                        <td>{BEYAN_TURU[r.beyanTuru] ?? r.beyanTuru}</td>
                        <td><Badge bg={r.durum === 'Tamamlandi' ? 'success' : r.durum === 'Iptal' ? 'secondary' : 'primary'}>{DURUM[r.durum] ?? r.durum}</Badge></td>
                        <td>{r.belediyeAdi || '—'}</td>
                        <td>{r.sicilNo || '—'}</td>
                        <td className="text-end">{r.beyanBedeli != null ? formatMoney(r.beyanBedeli) : '—'}</td>
                        <td>{r.beyanTarihi ? new Date(r.beyanTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                        <td>{r.gecerlilikTarihi ? new Date(r.gecerlilikTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                        <td>{r.hatirlatmaTarihi ? new Date(r.hatirlatmaTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                        <td>{r.muhatapAdi || '—'}</td>
                        <td>{r.yetkiAlindi ? 'Evet' : 'Hayır'}</td>
                        <td className="text-end">{openDebt > 0 ? formatMoney(openDebt) : '—'}</td>
                        <td className="text-end">{kasa !== 0 ? formatMoney(kasa) : '—'}</td>
                        <td><Button size="sm" variant="outline-secondary" onClick={() => setDetailId(r.id)}>Detay</Button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && list.length === 0 && <p className="text-muted p-3 mb-0">Kayıt yok. &quot;Yeni Beyan Ekle&quot; ile ekleyin.</p>}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => setShowForm(false)} size="xl" scrollable>
        <Modal.Header closeButton><Modal.Title>Yeni Beyan Ekle</Modal.Title></Modal.Header>
        <Modal.Body>
          <BeyanForm
            properties={properties}
            malikler={malikler}
            onSuccess={onFormSuccess}
            onCancel={() => setShowForm(false)}
          />
        </Modal.Body>
      </Modal>

      {detailId && (
        <BeyanDetayModal
          beyanId={detailId}
          onClose={onDetailClose}
        />
      )}
    </>
  )
}
