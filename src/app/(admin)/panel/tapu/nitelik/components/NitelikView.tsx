'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import NitelikForm from './NitelikForm'
import NitelikDetayModal from './NitelikDetayModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep açıldı',
  DOCS_PENDING: 'Evrak bekleniyor',
  SUBMITTED: 'Kuruma verildi',
  IN_PROGRESS: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}

const ISLEM_TURU_LABELS: Record<string, string> = {
  CINS_TASHIHI: 'Cins Tashihi',
  KAT_IRTIFAKI: 'Kat İrtifakı Kurulumu',
  KAT_MULKIYETI: 'Kat Mülkiyetine Geçiş',
  IFRAZ: 'İfraz',
  TEVHID: 'Tevhid',
  BAGIMSIZ_BOLUM: 'Bağımsız Bölüm Değişikliği',
  IMAR_DURUMU: 'İmar Durumu Değişikliği',
  ADRES_GUNCELLEME: 'Adres / Mahalle Güncelleme',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Row = {
  id: string
  propertyId: string
  islemTuru: string
  status: string
  basvuruTarihi: string | null
  sonucTarihi: string | null
  totalExpense: number
  hasDocument: boolean
  property: { id: string; title: string }
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
}

type Stats = {
  acikIslemler: number
  buAyTamamlanan: number
  turDagilimi: { islemTuru: string; count: number }[]
  toplamMasraf: number
  belgeEksik: number
  ortalamaTamamlanmaSuresi: number | null
}

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'basvuru_desc', label: 'Başvuru tarihi (yeniden eskiye)' },
  { value: 'basvuru_asc', label: 'Başvuru tarihi (eskiden yeniye)' },
  { value: 'sonuc_desc', label: 'Sonuç tarihi (yeniden eskiye)' },
]

export default function NitelikView() {
  const [list, setList] = useState<Row[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [turuFilter, setTuruFilter] = useState('')
  const [sortBy, setSortBy] = useState('created_desc')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [users, setUsers] = useState<{ id: string; firstName: string | null; lastName: string | null; email: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (turuFilter) params.set('islemTuru', turuFilter)
    if (sortBy) params.set('sort', sortBy)
    fetch(`/api/tapu/nitelik-degisiklik?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 400)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => { fetchList() }, [searchQ, statusFilter, turuFilter, sortBy])
  useEffect(() => {
    fetch('/api/tapu/nitelik-degisiklik/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList(); fetch('/api/tapu/nitelik-degisiklik/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetayClose = () => { setDetayId(null); fetchList(); fetch('/api/tapu/nitelik-degisiklik/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>TAŞINMAZ NİTELİK DEĞİŞİKLİĞİ İŞLEMLERİ</strong> — Tapu/İmar/Kat mülkiyeti vb. değişiklik takibi, PDF belge arşivi, harç/masraf kayıtları ve raporlama.
          </p>

          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md">
                <Card className="border-primary bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Açık işlemler</div>
                    <div className="fw-bold">{stats.acikIslemler}</div>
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
              <div className="col-6 col-md">
                <Card className="border-warning bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Toplam masraf</div>
                    <div className="fw-bold">{formatMoney(stats.toplamMasraf)}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-danger bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Belge eksik</div>
                    <div className="fw-bold">{stats.belgeEksik}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-info bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Ort. tamamlanma süresi</div>
                    <div className="fw-bold">{stats.ortalamaTamamlanmaSuresi != null ? `${stats.ortalamaTamamlanmaSuresi} gün` : '—'}</div>
                  </Card.Body>
                </Card>
              </div>
            </div>
          )}

          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, dosya no, kurum)</Form.Label>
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
                <Form.Select value={turuFilter} onChange={(e) => setTuruFilter(e.target.value)} size="sm">
                  <option value="">Tümü</option>
                  {Object.entries(ISLEM_TURU_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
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
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setTuruFilter(''); setSortBy('created_desc') }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto">
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Nitelik Değişikliği</Button>
            </div>
          </div>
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
                    <th>İşlem türü</th>
                    <th>Başvuru</th>
                    <th>Sonuç</th>
                    <th>Durum</th>
                    <th>Sorumlu</th>
                    <th className="text-end">Toplam masraf</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><span className="fw-medium">{r.property?.title ?? '—'}</span></td>
                      <td>{ISLEM_TURU_LABELS[r.islemTuru] ?? r.islemTuru}</td>
                      <td>{r.basvuruTarihi ? new Date(r.basvuruTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{r.sonucTarihi ? new Date(r.sonucTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge bg={r.status === 'COMPLETED' ? 'success' : r.status === 'REJECTED' || r.status === 'CANCELLED' ? 'danger' : 'secondary'}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </td>
                      <td>{r.assignedUser ? [r.assignedUser.firstName, r.assignedUser.lastName].filter(Boolean).join(' ') : '—'}</td>
                      <td className="text-end">{r.totalExpense > 0 ? formatMoney(r.totalExpense) : '—'}</td>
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
              {searchQ || statusFilter || turuFilter ? 'Filtreye uygun kayıt yok.' : 'Kayıt yok. "Yeni Nitelik Değişikliği" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="xl" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Nitelik değişikliği düzenle' : 'Yeni nitelik değişikliği'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <NitelikForm
            properties={properties}
            users={users}
            editId={editId}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
          />
        </Modal.Body>
      </Modal>

      {detayId && <NitelikDetayModal changeId={detayId} onClose={onDetayClose} onRefresh={fetchList} />}
    </>
  )
}
