'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import TapuForm from './TapuForm'
import TapuDetayModal from './TapuDetayModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  DOCS_PENDING: 'Evrak bekleniyor',
  APPOINTMENT_SET: 'Randevu alındı',
  UNDER_REVIEW: 'Kontrol aşaması',
  READY_FOR_TRANSFER: 'İşleme hazır',
  TRANSFER_COMPLETED: 'Tapu tamamlandı',
  CANCELLED: 'İptal',
}
const TYPE_LABELS: Record<string, string> = { ALIS: 'Alış', SATIS: 'Satış', DEVIR: 'Devir' }

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Row = {
  id: string
  propertyId: string
  transactionType: string
  status: string
  islemTarihi: string
  randevuTarihi: string | null
  islemBedeli: number | null
  currency: string
  hasDocument: boolean
  property: { id: string; title: string }
  malikCari: { id: string; name: string } | null
  malikCustomer: { id: string; adSoyad: string; firmaAdi: string | null } | null
  musteriCari: { id: string; name: string } | null
  musteriCustomer: { id: string; adSoyad: string; firmaAdi: string | null } | null
  bank: { id: string; bankName: string } | null
}

function malikLabel(r: Row): string {
  if (r.malikCustomer) return [r.malikCustomer.firmaAdi, r.malikCustomer.adSoyad].filter(Boolean).join(' / ') || r.malikCustomer.adSoyad
  if (r.malikCari?.name) return r.malikCari.name
  return '—'
}
function musteriLabel(r: Row): string {
  if (r.musteriCustomer) return [r.musteriCustomer.firmaAdi, r.musteriCustomer.adSoyad].filter(Boolean).join(' / ') || r.musteriCustomer.adSoyad
  if (r.musteriCari?.name) return r.musteriCari.name
  return '—'
}

type Stats = { devamEden: number; evrakBekleyen: number; randevuYaklasan: number; buAyTamamlanan: number; bankaBazli: { bankId: string | null; bankName: string; count: number }[] }

const SORT_OPTIONS = [
  { value: 'date_desc', label: 'İşlem tarihi (yeniden eskiye)' },
  { value: 'date_asc', label: 'İşlem tarihi (eskiden yeniye)' },
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'randevu_asc', label: 'Randevu (yakına)' },
]

export default function TapuView() {
  const [list, setList] = useState<Row[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [bankFilter, setBankFilter] = useState('')
  const [sortBy, setSortBy] = useState('date_desc')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [maliks, setMaliks] = useState<{ id: string; adSoyad: string; firmaAdi: string | null }[]>([])
  const [customers, setCustomers] = useState<{ id: string; adSoyad: string; firmaAdi: string | null }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [banks, setBanks] = useState<{ id: string; bankName: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)
  const [showBankForm, setShowBankForm] = useState(false)
  const [newBankName, setNewBankName] = useState('')
  const [addingBank, setAddingBank] = useState(false)

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (typeFilter) params.set('transactionType', typeFilter)
    if (bankFilter) params.set('bankId', bankFilter)
    if (sortBy) params.set('sort', sortBy)
    fetch(`/api/tapu/transactions?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 400)
    return () => clearTimeout(t)
  }, [searchInput])

  const refetchCaris = () => {
    fetch('/api/finans/caris')
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d)) setCaris(d) })
      .catch(() => {})
  }
  const refetchMaliksAndCustomers = () => {
    fetch('/api/customers?tip=Malik').then((r) => r.json()).then((d) => { if (Array.isArray(d)) setMaliks(d) }).catch(() => {})
    fetch('/api/customers').then((r) => r.json()).then((d) => { if (Array.isArray(d)) setCustomers(d) }).catch(() => {})
  }

  useEffect(() => { fetchList() }, [searchQ, statusFilter, typeFilter, bankFilter, sortBy])
  useEffect(() => {
    fetch('/api/tapu/transactions/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    refetchMaliksAndCustomers()
    refetchCaris()
    fetch('/api/tapu/banks').then((r) => r.json()).then((d) => setBanks(Array.isArray(d) ? d : []))
  }, [])

  // Form açıldığında listeleri DB'den tekrar çek (malik/müşteri/vekil dropdown'ları dolu olsun)
  useEffect(() => {
    if (showForm) {
      refetchMaliksAndCustomers()
      refetchCaris()
    }
  }, [showForm])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList(); if (stats) fetch('/api/tapu/transactions/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetayClose = () => { setDetayId(null); fetchList(); if (stats) fetch('/api/tapu/transactions/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  const addBank = () => {
    if (!newBankName.trim()) { toast.warning('Banka adı girin'); return }
    setAddingBank(true)
    fetch('/api/tapu/banks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankName: newBankName.trim(), isActive: true }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Banka eklendi.')
        setNewBankName('')
        setShowBankForm(false)
        fetch('/api/tapu/banks').then((r) => r.json()).then((x) => setBanks(Array.isArray(x) ? x : []))
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setAddingBank(false))
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>TAPU TAKİP MODÜLÜ</strong> — Taşınmaz Alış / Satış Takibi (Malik + Müşteri + Banka + PDF). Taşınmazların tapu/devir işlemlerini takip edin, malik ve müşteri carilerini ilişkilendirin, belgeleri PDF olarak arşivleyin.
          </p>

          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md">
                <Card className="border-primary bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Devam eden</div>
                    <div className="fw-bold">{stats.devamEden}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-warning bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Evrak bekleyen</div>
                    <div className="fw-bold">{stats.evrakBekleyen}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-info bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Randevusu yaklaşan</div>
                    <div className="fw-bold">{stats.randevuYaklasan}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-success bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Bu ay tamamlanan</div>
                    <div className="fw-bold">{stats.buAyTamamlanan}</div>
                  </Card.Body>
                </Card>
              </div>
              {stats.bankaBazli?.length > 0 && (
                <div className="col-12 col-md">
                  <Card className="border-secondary bg-light">
                    <Card.Body className="py-2 px-3">
                      <div className="small text-muted">Banka bazlı</div>
                      <div className="small">{stats.bankaBazli.map((b) => `${b.bankName}: ${b.count}`).join(', ')}</div>
                    </Card.Body>
                  </Card>
                </div>
              )}
            </div>
          )}

          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, malik, müşteri)</Form.Label>
                <Form.Control type="search" placeholder="Ara..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} size="sm" />
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Durum</Form.Label>
                <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} size="sm">
                  <option value="">Tümü</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">İşlem türü</Form.Label>
                <Form.Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} size="sm">
                  <option value="">Tümü</option>
                  {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Banka</Form.Label>
                <Form.Select value={bankFilter} onChange={(e) => setBankFilter(e.target.value)} size="sm">
                  <option value="">Tümü</option>
                  {banks.map((b) => <option key={b.id} value={b.id}>{b.bankName}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Sırala</Form.Label>
                <Form.Select value={sortBy} onChange={(e) => setSortBy(e.target.value)} size="sm">
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-1">
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setTypeFilter(''); setBankFilter(''); setSortBy('date_desc') }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto d-flex gap-1">
              <Button variant="outline-secondary" size="sm" onClick={() => setShowBankForm((v) => !v)} title="Banka ekle">Banka</Button>
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Tapu İşlemi</Button>
            </div>
          </div>
          {showBankForm && (
            <div className="mt-2 pt-2 border-top d-flex flex-wrap gap-2 align-items-center">
              <Form.Control size="sm" placeholder="Banka adı" value={newBankName} onChange={(e) => setNewBankName(e.target.value)} style={{ maxWidth: 200 }} />
              <Button size="sm" variant="outline-primary" disabled={addingBank || !newBankName.trim()} onClick={addBank}>{addingBank ? 'Ekleniyor...' : 'Banka Ekle'}</Button>
              <span className="small text-muted">Tapu işleminde kredi için kullanılacak bankaları buradan ekleyin.</span>
            </div>
          )}
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && <p className="text-muted small px-3 pt-2 mb-0">{list.length} işlem</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Taşınmaz</th>
                    <th>Tür</th>
                    <th>Malik</th>
                    <th>Müşteri</th>
                    <th>İşlem tarihi</th>
                    <th>Randevu</th>
                    <th>Durum</th>
                    <th>Banka</th>
                    <th className="text-end">Bedel</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><span className="fw-medium">{r.property?.title ?? '—'}</span></td>
                      <td><Badge bg="info">{TYPE_LABELS[r.transactionType] ?? r.transactionType}</Badge></td>
                      <td>{malikLabel(r)}</td>
                      <td>{musteriLabel(r)}</td>
                      <td>{new Date(r.islemTarihi).toLocaleDateString('tr-TR')}</td>
                      <td>{r.randevuTarihi ? new Date(r.randevuTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge bg={r.status === 'TRANSFER_COMPLETED' ? 'success' : r.status === 'CANCELLED' ? 'danger' : 'secondary'}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </td>
                      <td>{r.bank?.bankName ?? '—'}</td>
                      <td className="text-end">{r.islemBedeli != null ? formatMoney(r.islemBedeli, r.currency) : '—'}</td>
                      <td>{r.hasDocument ? <span className="text-success">Var</span> : <span className="text-warning">Yok</span>}</td>
                      <td>
                        <Button size="sm" variant="outline-primary" className="me-1" onClick={() => setDetayId(r.id)}>Detay</Button>
                        <Button size="sm" variant="outline-secondary" onClick={() => { setEditId(r.id); setShowForm(true) }}>Düzenle</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && list.length === 0 && (
            <p className="text-muted p-3 mb-0">
              {searchQ || statusFilter || typeFilter || bankFilter ? 'Filtreye uygun kayıt yok.' : 'Kayıt yok. "Yeni Tapu İşlemi" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="xl" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Tapu işlemi düzenle' : 'Yeni tapu işlemi'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <TapuForm
            properties={properties}
            maliks={maliks}
            customers={customers}
            caris={caris}
            banks={banks}
            editId={editId}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
            onCariRefetch={refetchCaris}
            onMalikMusteriRefetch={refetchMaliksAndCustomers}
          />
        </Modal.Body>
      </Modal>

      {detayId && <TapuDetayModal transactionId={detayId} onClose={onDetayClose} onRefresh={fetchList} />}
    </>
  )
}
