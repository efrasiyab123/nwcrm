'use client'

import { useCallback, useEffect, useState } from 'react'
import { Badge, Button, Card, Col, Form, Modal, Row, Table } from 'react-bootstrap'

type BuildingProject = {
  id: string
  name: string
  city: string | null
  district: string | null
  neighborhood: string | null
  block: string | null
  parcel: string | null
  municipality: string | null
  ownerName: string | null
  contractorName: string | null
  floorCount: number | null
  unitCount: number | null
  constructionArea: number | null
  permitNo: string | null
  permitDate: string | null
  status: string
  updatedAt: string
}

const STATUS: Record<string, { label: string; bg: string }> = {
  HAZIRLIK: { label: 'Hazırlık', bg: 'secondary' },
  BASVURU: { label: 'Başvuruda', bg: 'info' },
  EKSIK: { label: 'Eksik Belge', bg: 'danger' },
  ONAYLANDI: { label: 'Ruhsat Alındı', bg: 'primary' },
  INSAATTA: { label: 'İnşaatta', bg: 'warning' },
  ISKAN: { label: 'İskân Aşamasında', bg: 'info' },
  TAMAMLANDI: { label: 'Tamamlandı', bg: 'success' },
  IPTAL: { label: 'İptal', bg: 'dark' },
}

const BUILDING_CLASSES = ['1A', '1B', '2A', '2B', '2C', '3A', '3B', '3C', '4A', '4B', '4C', '5A', '5B', '5C', '5D']

const EMPTY_FORM = {
  name: '',
  status: 'HAZIRLIK',
  city: 'Konya',
  district: '',
  neighborhood: '',
  block: '',
  parcel: '',
  municipality: '',
  address: '',
  ownerName: '',
  contractorName: '',
  inspectionFirm: '',
  buildingClass: '',
  floorCount: '',
  unitCount: '',
  constructionArea: '',
  permitNo: '',
  applicationDate: '',
  permitDate: '',
  note: '',
}

const dateText = (v?: string | null) => (v ? new Date(v).toLocaleDateString('tr-TR') : '—')
const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' / ') || '—'

export default function InsaatListView() {
  const [list, setList] = useState<BuildingProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')

  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async (query: string, st: string) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (query) params.set('q', query)
      if (st) params.set('status', st)
      const res = await fetch(`/api/ruhsat/insaat?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Liste alınamadı')
      setList(data.list || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Liste alınamadı')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => load(q.trim(), status), 300)
    return () => clearTimeout(t)
  }, [q, status, load])

  const set = (key: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const openCreate = () => {
    setForm(EMPTY_FORM)
    setFormError('')
    setShowCreate(true)
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError('İnşaat adı zorunlu')
      return
    }
    setSaving(true)
    setFormError('')
    try {
      const res = await fetch('/api/ruhsat/insaat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data?.error || 'Kaydedilemedi')
      setShowCreate(false)
      await load(q.trim(), status)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Card>
        <Card.Header className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div>
            <h4 className="card-title mb-0">İnşaatlar</h4>
            <p className="small text-muted mb-0">Yapı ruhsatı ve iskân sürecindeki inşaatlar</p>
          </div>
          <Button variant="primary" onClick={openCreate}>
            + İnşaat Ekle
          </Button>
        </Card.Header>
        <Card.Body className="border-bottom">
          <Row className="g-2">
            <Col md={6}>
              <Form.Control
                size="sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="İnşaat adı, ada/parsel, yapı sahibi, müteahhit, ruhsat no..."
              />
            </Col>
            <Col md={3}>
              <Form.Select size="sm" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Tüm durumlar</option>
                {Object.entries(STATUS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
          </Row>
        </Card.Body>
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0 align-middle">
              <thead className="bg-light-subtle">
                <tr>
                  <th>İnşaat Adı</th>
                  <th>Konum</th>
                  <th>Ada / Parsel</th>
                  <th>Yapı Sahibi</th>
                  <th>Müteahhit</th>
                  <th className="text-center">Kat</th>
                  <th className="text-center">B.B.</th>
                  <th className="text-end">İnşaat Alanı</th>
                  <th>Ruhsat No</th>
                  <th>Ruhsat Tarihi</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={11} className="text-muted p-3">
                      Yükleniyor...
                    </td>
                  </tr>
                )}
                {!loading && error && (
                  <tr>
                    <td colSpan={11} className="text-danger p-3">
                      {error}
                    </td>
                  </tr>
                )}
                {!loading && !error && list.length === 0 && (
                  <tr>
                    <td colSpan={11} className="text-muted p-3">
                      Henüz inşaat eklenmemiş. Sağ üstteki “İnşaat Ekle” ile başlayın.
                    </td>
                  </tr>
                )}
                {!loading &&
                  !error &&
                  list.map((r) => {
                    const st = STATUS[r.status] || { label: r.status, bg: 'secondary' }
                    return (
                      <tr key={r.id}>
                        <td className="fw-semibold">{r.name}</td>
                        <td>{join(r.city, r.district, r.neighborhood)}</td>
                        <td>{r.block || r.parcel ? `${r.block || '—'} / ${r.parcel || '—'}` : '—'}</td>
                        <td>{r.ownerName || '—'}</td>
                        <td>{r.contractorName || '—'}</td>
                        <td className="text-center">{r.floorCount ?? '—'}</td>
                        <td className="text-center">{r.unitCount ?? '—'}</td>
                        <td className="text-end">{r.constructionArea != null ? `${r.constructionArea.toLocaleString('tr-TR')} m²` : '—'}</td>
                        <td>{r.permitNo || '—'}</td>
                        <td>{dateText(r.permitDate)}</td>
                        <td>
                          <Badge bg={st.bg}>{st.label}</Badge>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </Table>
          </div>
        </Card.Body>
        {!loading && !error && list.length > 0 && (
          <Card.Footer className="small text-muted">Toplam {list.length} inşaat</Card.Footer>
        )}
      </Card>

      <Modal show={showCreate} onHide={() => !saving && setShowCreate(false)} size="lg" centered>
        <Form onSubmit={save}>
          <Modal.Header closeButton>
            <Modal.Title>İnşaat Ekle</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <div className="alert alert-danger py-2">{formError}</div>}

            <h6 className="text-muted text-uppercase small mb-2">Genel</h6>
            <Row className="g-2 mb-3">
              <Col md={8}>
                <Form.Label className="small">İnşaat Adı *</Form.Label>
                <Form.Control value={form.name} onChange={set('name')} placeholder="Örn. Hocacihan Konutları" autoFocus />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Durum</Form.Label>
                <Form.Select value={form.status} onChange={set('status')}>
                  {Object.entries(STATUS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
            </Row>

            <h6 className="text-muted text-uppercase small mb-2">Konum ve Tapu</h6>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Form.Label className="small">İl</Form.Label>
                <Form.Control value={form.city} onChange={set('city')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">İlçe</Form.Label>
                <Form.Control value={form.district} onChange={set('district')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Mahalle</Form.Label>
                <Form.Control value={form.neighborhood} onChange={set('neighborhood')} />
              </Col>
              <Col md={3}>
                <Form.Label className="small">Ada</Form.Label>
                <Form.Control value={form.block} onChange={set('block')} />
              </Col>
              <Col md={3}>
                <Form.Label className="small">Parsel</Form.Label>
                <Form.Control value={form.parcel} onChange={set('parcel')} />
              </Col>
              <Col md={6}>
                <Form.Label className="small">Belediye</Form.Label>
                <Form.Control value={form.municipality} onChange={set('municipality')} placeholder="Örn. Selçuklu Belediyesi" />
              </Col>
              <Col md={12}>
                <Form.Label className="small">Adres</Form.Label>
                <Form.Control value={form.address} onChange={set('address')} />
              </Col>
            </Row>

            <h6 className="text-muted text-uppercase small mb-2">Taraflar</h6>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Form.Label className="small">Yapı Sahibi</Form.Label>
                <Form.Control value={form.ownerName} onChange={set('ownerName')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Müteahhit</Form.Label>
                <Form.Control value={form.contractorName} onChange={set('contractorName')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Yapı Denetim Firması</Form.Label>
                <Form.Control value={form.inspectionFirm} onChange={set('inspectionFirm')} />
              </Col>
            </Row>

            <h6 className="text-muted text-uppercase small mb-2">Yapı Bilgileri</h6>
            <Row className="g-2 mb-3">
              <Col md={3}>
                <Form.Label className="small">Yapı Sınıfı</Form.Label>
                <Form.Select value={form.buildingClass} onChange={set('buildingClass')}>
                  <option value="">Seçiniz</option>
                  {BUILDING_CLASSES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label className="small">Kat Adedi</Form.Label>
                <Form.Control type="number" min={0} value={form.floorCount} onChange={set('floorCount')} />
              </Col>
              <Col md={3}>
                <Form.Label className="small">Bağımsız Bölüm</Form.Label>
                <Form.Control type="number" min={0} value={form.unitCount} onChange={set('unitCount')} />
              </Col>
              <Col md={3}>
                <Form.Label className="small">İnşaat Alanı (m²)</Form.Label>
                <Form.Control inputMode="decimal" value={form.constructionArea} onChange={set('constructionArea')} />
              </Col>
            </Row>

            <h6 className="text-muted text-uppercase small mb-2">Ruhsat</h6>
            <Row className="g-2 mb-3">
              <Col md={4}>
                <Form.Label className="small">Ruhsat No</Form.Label>
                <Form.Control value={form.permitNo} onChange={set('permitNo')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Başvuru Tarihi</Form.Label>
                <Form.Control type="date" value={form.applicationDate} onChange={set('applicationDate')} />
              </Col>
              <Col md={4}>
                <Form.Label className="small">Ruhsat Tarihi</Form.Label>
                <Form.Control type="date" value={form.permitDate} onChange={set('permitDate')} />
              </Col>
            </Row>

            <Form.Label className="small">Not</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.note} onChange={set('note')} />
          </Modal.Body>
          <Modal.Footer>
            <Button variant="light" onClick={() => setShowCreate(false)} disabled={saving}>
              Vazgeç
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  )
}
