'use client'

import { useEffect, useState } from 'react'
import PageTitle from '@/components/PageTitle'
import { Badge, Button, Card, CardBody, CardHeader, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Supplier = {
  id: string
  name: string
  phone?: string | null
  email?: string | null
  specialties?: string[] | null
  score?: number
  isActiveWorker?: boolean
}
type Property = { id: string; title: string; city?: string | null; district?: string | null }
type Dispatch = {
  id: string
  supplierCariId: string
  propertyId?: string | null
  city?: string | null
  district?: string | null
  complaintTitle: string
  complaintDetail?: string | null
  requestedAmount?: number | null
  currency: string
  status: string
  sentAt?: string | null
  completedAt?: string | null
  note?: string | null
  supplierCari: Supplier
  property?: Property | null
  media: Array<{ id: string; fileUrl: string; fileName?: string | null }>
}

export default function TedarikcilerPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [dispatches, setDispatches] = useState<Dispatch[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [loading, setLoading] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const [showCreateSupplier, setShowCreateSupplier] = useState(false)
  const [selected, setSelected] = useState<Dispatch | null>(null)
  const [newMedia, setNewMedia] = useState<Array<{ fileUrl: string; fileName?: string }>>([])
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    district: '',
    description: '',
    specialtiesText: '',
    score: '0',
    isActiveWorker: true,
  })

  const [form, setForm] = useState({
    supplierCariId: '',
    propertyId: '',
    city: '',
    district: '',
    complaintTitle: '',
    complaintDetail: '',
    requestedAmount: '',
    status: 'PENDING',
    sentAt: '',
    note: '',
  })

  const fetchAll = async () => {
    setLoading(true)
    try {
      const [dispatchRes, propertyRes] = await Promise.all([
        fetch('/api/personel/tedarikciler', { cache: 'no-store' }),
        fetch('/api/properties', { cache: 'no-store' }),
      ])
      const dispatchData = (await dispatchRes.json().catch(() => ({}))) as { suppliers?: Supplier[]; dispatches?: Dispatch[] }
      const propertyData = (await propertyRes.json().catch(() => [])) as Property[]
      setSuppliers(Array.isArray(dispatchData.suppliers) ? dispatchData.suppliers : [])
      setDispatches(Array.isArray(dispatchData.dispatches) ? dispatchData.dispatches : [])
      setProperties(Array.isArray(propertyData) ? propertyData : [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  const createDispatch = async () => {
    if (!form.supplierCariId || !form.complaintTitle.trim()) {
      return toast.info('Usta ve iş başlığı zorunlu')
    }
    const res = await fetch('/api/personel/tedarikciler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        requestedAmount: form.requestedAmount ? Number(form.requestedAmount) : null,
        propertyId: form.propertyId || null,
        sentAt: form.sentAt || null,
        media: newMedia,
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return toast.error(data.error || 'Kayıt açılamadı')
    toast.success('Usta sevk kaydı oluşturuldu')
    setShowCreate(false)
    setNewMedia([])
    setForm({
      supplierCariId: '',
      propertyId: '',
      city: '',
      district: '',
      complaintTitle: '',
      complaintDetail: '',
      requestedAmount: '',
      status: 'PENDING',
      sentAt: '',
      note: '',
    })
    fetchAll()
  }

  const updateDispatch = async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/personel/tedarikciler/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return toast.error(data.error || 'Güncellenemedi')
    toast.success('Kayıt güncellendi')
    fetchAll()
  }

  const createSupplier = async () => {
    if (!supplierForm.name.trim()) return toast.info('Usta adı zorunlu')
    const address = [supplierForm.city.trim(), supplierForm.district.trim()].filter(Boolean).join(' / ')
    const res = await fetch('/api/finans/caris', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: supplierForm.name.trim(),
        type: 'Tedarikci',
        phone: supplierForm.phone.trim() || null,
        email: supplierForm.email.trim() || null,
        address: address || null,
        description: supplierForm.description.trim() || null,
        specialties: supplierForm.specialtiesText
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        score: supplierForm.score ? Number(supplierForm.score) : 0,
        isActiveWorker: supplierForm.isActiveWorker,
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) return toast.error(data.error || 'Usta eklenemedi')
    toast.success('Usta eklendi')
    setShowCreateSupplier(false)
    setSupplierForm({ name: '', phone: '', email: '', city: '', district: '', description: '', specialtiesText: '', score: '0', isActiveWorker: true })
    fetchAll()
  }

  const uploadMedia = async (files: FileList | null) => {
    if (!files?.length) return
    const fd = new FormData()
    Array.from(files).forEach((f) => fd.append('files', f))
    const res = await fetch('/api/upload', { method: 'POST', body: fd })
    const data = (await res.json().catch(() => ({}))) as { files?: Array<{ url: string; originalName: string }>; error?: string }
    if (!res.ok) return toast.error(data.error || 'Yukleme basarisiz')
    const added = (data.files || []).map((f) => ({ fileUrl: f.url, fileName: f.originalName }))
    setNewMedia((prev) => [...prev, ...added])
  }

  return (
    <>
      <PageTitle title="Tedarikçi / Usta Havuzu" subName="Müşteri & Personel" />
      <div className="d-flex justify-content-end mb-3">
        <Button variant="outline-primary" className="me-2" onClick={() => setShowCreateSupplier(true)}>
          + Yeni Usta Ekle
        </Button>
        <Button onClick={() => setShowCreate(true)}>+ Yeni Usta Sevk Kaydı</Button>
      </div>

      <Card>
        <CardHeader className="fw-semibold">Usta Sevk ve Şikayet Takibi</CardHeader>
        <CardBody className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0">
              <thead>
                <tr>
                  <th>Usta</th>
                  <th>İş / Şikayet</th>
                  <th>Lokasyon</th>
                  <th>Mülk</th>
                  <th>Ücret Talebi</th>
                  <th>Durum</th>
                  <th>Gönderim</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {dispatches.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="fw-semibold">{d.supplierCari?.name}</div>
                      <div className="small">
                        <Badge bg={d.supplierCari?.isActiveWorker === false ? 'secondary' : 'success'}>
                          {d.supplierCari?.isActiveWorker === false ? 'Pasif' : 'Aktif'}
                        </Badge>
                        <span className="ms-2 text-muted">Puan: {d.supplierCari?.score ?? 0}</span>
                      </div>
                      <div className="small text-muted">
                        Uzmanlık:{' '}
                        {Array.isArray(d.supplierCari?.specialties) && d.supplierCari.specialties.length
                          ? d.supplierCari.specialties.join(', ')
                          : '-'}
                      </div>
                      <div className="small text-muted">{d.supplierCari?.phone || '-'}</div>
                    </td>
                    <td>
                      <div className="fw-semibold">{d.complaintTitle}</div>
                      <div className="small text-muted">{d.complaintDetail || '-'}</div>
                    </td>
                    <td>{[d.city, d.district].filter(Boolean).join(' / ') || '-'}</td>
                    <td>{d.property?.title || '-'}</td>
                    <td>{d.requestedAmount != null ? `${d.requestedAmount} ${d.currency}` : '-'}</td>
                    <td>
                      <Badge bg={d.status === 'DONE' ? 'success' : d.status === 'IN_PROGRESS' ? 'warning' : 'secondary'}>{d.status}</Badge>
                    </td>
                    <td>{d.sentAt ? new Date(d.sentAt).toLocaleDateString('tr-TR') : '-'}</td>
                    <td>
                      <Button size="sm" variant="outline-dark" onClick={() => setSelected(d)}>
                        Detay
                      </Button>
                    </td>
                  </tr>
                ))}
                {!dispatches.length && (
                  <tr>
                    <td colSpan={8} className="text-muted">
                      {loading ? 'Yükleniyor...' : 'Kayıt bulunamadı'}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Yeni Usta Sevk Kaydı</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={6}>
              <Form.Label>Usta *</Form.Label>
              <Form.Select value={form.supplierCariId} onChange={(e) => setForm((s) => ({ ...s, supplierCariId: e.target.value }))}>
                <option value="">Seçiniz</option>
                {suppliers.filter((s) => s.isActiveWorker !== false).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label>Mülk</Form.Label>
              <Form.Select value={form.propertyId} onChange={(e) => setForm((s) => ({ ...s, propertyId: e.target.value }))}>
                <option value="">Seçiniz</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label>Şehir</Form.Label>
              <Form.Control value={form.city} onChange={(e) => setForm((s) => ({ ...s, city: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>İlçe</Form.Label>
              <Form.Control value={form.district} onChange={(e) => setForm((s) => ({ ...s, district: e.target.value }))} />
            </Col>
            <Col md={12}>
              <Form.Label>İş / Şikayet Başlığı *</Form.Label>
              <Form.Control value={form.complaintTitle} onChange={(e) => setForm((s) => ({ ...s, complaintTitle: e.target.value }))} />
            </Col>
            <Col md={12}>
              <Form.Label>Detay</Form.Label>
              <Form.Control as="textarea" rows={3} value={form.complaintDetail} onChange={(e) => setForm((s) => ({ ...s, complaintDetail: e.target.value }))} />
            </Col>
            <Col md={4}>
              <Form.Label>Talep Ücret</Form.Label>
              <Form.Control type="number" value={form.requestedAmount} onChange={(e) => setForm((s) => ({ ...s, requestedAmount: e.target.value }))} />
            </Col>
            <Col md={4}>
              <Form.Label>Durum</Form.Label>
              <Form.Select value={form.status} onChange={(e) => setForm((s) => ({ ...s, status: e.target.value }))}>
                <option value="PENDING">PENDING</option>
                <option value="SENT">SENT</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="DONE">DONE</option>
                <option value="CANCELLED">CANCELLED</option>
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Gönderim Tarihi</Form.Label>
              <Form.Control type="date" value={form.sentAt} onChange={(e) => setForm((s) => ({ ...s, sentAt: e.target.value }))} />
            </Col>
            <Col md={12}>
              <Form.Label>Hata Fotoğrafı / Ek Dosya</Form.Label>
              <Form.Control type="file" multiple onChange={(e) => uploadMedia((e.target as HTMLInputElement).files)} />
              {!!newMedia.length && <div className="small text-muted mt-1">{newMedia.length} dosya eklendi</div>}
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreate(false)}>
            Vazgeç
          </Button>
          <Button onClick={createDispatch}>Kaydet</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showCreateSupplier} onHide={() => setShowCreateSupplier(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Yeni Usta Ekle</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={12}>
              <Form.Label>Usta Adı *</Form.Label>
              <Form.Control value={supplierForm.name} onChange={(e) => setSupplierForm((s) => ({ ...s, name: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>Telefon</Form.Label>
              <Form.Control value={supplierForm.phone} onChange={(e) => setSupplierForm((s) => ({ ...s, phone: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>Email</Form.Label>
              <Form.Control value={supplierForm.email} onChange={(e) => setSupplierForm((s) => ({ ...s, email: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>Şehir</Form.Label>
              <Form.Control value={supplierForm.city} onChange={(e) => setSupplierForm((s) => ({ ...s, city: e.target.value }))} />
            </Col>
            <Col md={6}>
              <Form.Label>İlçe</Form.Label>
              <Form.Control value={supplierForm.district} onChange={(e) => setSupplierForm((s) => ({ ...s, district: e.target.value }))} />
            </Col>
            <Col md={12}>
              <Form.Label>Açıklama</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={supplierForm.description}
                onChange={(e) => setSupplierForm((s) => ({ ...s, description: e.target.value }))}
              />
            </Col>
            <Col md={12}>
              <Form.Label>Uzmanlık Türleri (virgülle)</Form.Label>
              <Form.Control
                placeholder="elektrik, su, boya"
                value={supplierForm.specialtiesText}
                onChange={(e) => setSupplierForm((s) => ({ ...s, specialtiesText: e.target.value }))}
              />
            </Col>
            <Col md={6}>
              <Form.Label>Puan (0-100)</Form.Label>
              <Form.Control
                type="number"
                min={0}
                max={100}
                value={supplierForm.score}
                onChange={(e) => setSupplierForm((s) => ({ ...s, score: e.target.value }))}
              />
            </Col>
            <Col md={6} className="d-flex align-items-end">
              <Form.Check
                type="switch"
                label={supplierForm.isActiveWorker ? 'Aktif' : 'Pasif'}
                checked={supplierForm.isActiveWorker}
                onChange={(e) => setSupplierForm((s) => ({ ...s, isActiveWorker: e.target.checked }))}
              />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowCreateSupplier(false)}>
            Vazgeç
          </Button>
          <Button onClick={createSupplier}>Kaydet</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={!!selected} onHide={() => setSelected(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Sevk Detayı</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!selected ? null : (
            <Row className="g-2">
              <Col md={6}>
                <div className="small text-muted">Usta</div>
                <div className="fw-semibold">{selected.supplierCari?.name}</div>
              </Col>
              <Col md={6}>
                <div className="small text-muted">İş Başlığı</div>
                <div className="fw-semibold">{selected.complaintTitle}</div>
              </Col>
              <Col md={4}>
                <Form.Label>Durum</Form.Label>
                <Form.Select value={selected.status} onChange={(e) => setSelected({ ...selected, status: e.target.value })}>
                  <option value="PENDING">PENDING</option>
                  <option value="SENT">SENT</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="DONE">DONE</option>
                  <option value="CANCELLED">CANCELLED</option>
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label>Talep Ücret</Form.Label>
                <Form.Control
                  type="number"
                  value={selected.requestedAmount ?? ''}
                  onChange={(e) => setSelected({ ...selected, requestedAmount: e.target.value ? Number(e.target.value) : null })}
                />
              </Col>
              <Col md={4}>
                <Form.Label>Tamamlanma</Form.Label>
                <Form.Control
                  type="date"
                  value={selected.completedAt ? new Date(selected.completedAt).toISOString().slice(0, 10) : ''}
                  onChange={(e) => setSelected({ ...selected, completedAt: e.target.value || null })}
                />
              </Col>
              <Col md={12}>
                <div className="small text-muted mb-1">Hata Fotoğrafları / Ekler</div>
                <div className="d-flex gap-2 flex-wrap">
                  {selected.media.map((m) => (
                    <a key={m.id} href={m.fileUrl} target="_blank" rel="noreferrer" className="badge text-bg-light border text-decoration-none">
                      {m.fileName || 'Dosya'}
                    </a>
                  ))}
                  {!selected.media.length && <span className="small text-muted">Ek dosya yok</span>}
                </div>
              </Col>
            </Row>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Kapat
          </Button>
          <Button
            onClick={() => {
              if (!selected) return
              updateDispatch(selected.id, {
                status: selected.status,
                requestedAmount: selected.requestedAmount ?? null,
                completedAt: selected.completedAt || null,
              })
              setSelected(null)
            }}
          >
            Güncelle
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
