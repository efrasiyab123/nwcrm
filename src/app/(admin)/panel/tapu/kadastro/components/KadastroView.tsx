'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, Form, Modal, Table } from 'react-bootstrap'
import KadastroForm from './KadastroForm'
import KadastroDetayModal from './KadastroDetayModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  APPLIED: 'Başvuru Yapıldı',
  UNDER_REVIEW: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}

const ISLEM_TURU_LABELS: Record<string, string> = {
  YOLU_OLMAYAN: 'Yolu Olmayan Parsel',
  IMAR_INCELEME: 'İmar İncelemesi',
  IFRAZ: 'İfraz',
  TEVHID: 'Tevhid',
  YOLA_TERK: 'Yola Terk',
  SINIR_DUZELTME: 'Sınır Düzeltme',
  ALAN_GUNCELLEME: 'Alan Güncelleme',
  NITELIK_DEGISIM_TAKIP: 'Nitelik Değişim Takibi',
  KADASTRO_ITIRAZ: 'Kadastro İtiraz',
  DIGER: 'Diğer',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Row = {
  id: string
  kadastroDosyaNo?: string | null
  islemTuru: string
  status: string
  il: string | null
  ilce: string | null
  ada: string | null
  parsel: string | null
  riskSkoru: number
  totalExpense: number
  hasDocument: boolean
  property: { id: string; title: string }
  malikCari: { id: string; name: string } | null
}

type Stats = {
  yoluOlmayanParsel: number
  niteligiDegisecek: number
  ifrazSureci: number
  riskliParseller: number
  buAyTamamlanan: number
  toplamMasraf: number
}

export default function KadastroView() {
  const [list, setList] = useState<Row[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [turuFilter, setTuruFilter] = useState('')
  const [sortBy, setSortBy] = useState('created_desc')
  const [properties, setProperties] = useState<{ id: string; title: string; city?: string | null; district?: string | null; neighborhood?: string | null }[]>([])
  const [users, setUsers] = useState<{ id: string; firstName: string | null; lastName: string | null; email: string }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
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
    fetch(`/api/tapu/kadastro?${params.toString()}`)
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
    fetch('/api/tapu/kadastro/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList(); fetch('/api/tapu/kadastro/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetayClose = () => { setDetayId(null); fetchList(); fetch('/api/tapu/kadastro/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>KADASTRO İŞLEMLERİ MODÜLÜ</strong> — Parsel bazlı kadastro, yol durumu, imar ve risk takibi; belge arşivi ve finans masraf entegrasyonu.
          </p>

          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Yolu olmayan parsel</div><div className="fw-bold">{stats.yoluOlmayanParsel}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-warning bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Niteliği değişecek</div><div className="fw-bold">{stats.niteligiDegisecek}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-info bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">İfraz süreci</div><div className="fw-bold">{stats.ifrazSureci}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Riskli parseller</div><div className="fw-bold">{stats.riskliParseller}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-success bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu ay tamamlanan</div><div className="fw-bold">{stats.buAyTamamlanan}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-primary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Toplam masraf</div><div className="fw-bold">{formatMoney(stats.toplamMasraf)}</div></Card.Body></Card></div>
            </div>
          )}

          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3"><Form.Label className="small">Ara</Form.Label><Form.Control size="sm" type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Taşınmaz, ada, parsel..." /></div>
            <div className="col-12 col-md-2"><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Tümü</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></div>
            <div className="col-12 col-md-2"><Form.Label className="small">İşlem türü</Form.Label><Form.Select size="sm" value={turuFilter} onChange={(e) => setTuruFilter(e.target.value)}><option value="">Tümü</option>{Object.entries(ISLEM_TURU_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></div>
            <div className="col-12 col-md-2"><Form.Label className="small">Sırala</Form.Label><Form.Select size="sm" value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="created_desc">Kayıt (yeniden eskiye)</option><option value="basvuru_desc">Başvuru (yeniden eskiye)</option><option value="basvuru_asc">Başvuru (eskiden yeniye)</option><option value="olcum_desc">Ölçüm (yeniden eskiye)</option></Form.Select></div>
            <div className="col-12 col-md-1"><Button size="sm" variant="outline-secondary" onClick={() => { setSearchInput(''); setStatusFilter(''); setTuruFilter(''); setSortBy('created_desc') }}>Temizle</Button></div>
            <div className="col-12 col-md-auto ms-md-auto"><Button size="sm" variant="primary" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Kadastro Kaydı</Button></div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead><tr><th>Dosya No</th><th>Taşınmaz</th><th>İşlem</th><th>Ada/Parsel</th><th>Durum</th><th>Risk</th><th>Masraf</th><th>PDF</th><th></th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.kadastroDosyaNo ?? '—'}</td>
                      <td>{r.property?.title ?? '—'}</td>
                      <td>{ISLEM_TURU_LABELS[r.islemTuru] ?? r.islemTuru}</td>
                      <td>{r.ada || '—'} / {r.parsel || '—'}</td>
                      <td><Badge bg={r.status === 'COMPLETED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'secondary'}>{STATUS_LABELS[r.status] ?? r.status}</Badge></td>
                      <td><Badge bg={r.riskSkoru >= 40 ? 'danger' : r.riskSkoru >= 20 ? 'warning' : 'success'}>{r.riskSkoru}</Badge></td>
                      <td>{r.totalExpense > 0 ? formatMoney(r.totalExpense) : '—'}</td>
                      <td>{r.hasDocument ? <span className="text-success">Var</span> : <span className="text-warning">Yok</span>}</td>
                      <td><Button size="sm" variant="outline-primary" className="me-1" onClick={() => setDetayId(r.id)}>Detay</Button><Button size="sm" variant="outline-secondary" onClick={() => { setEditId(r.id); setShowForm(true) }}>Düzenle</Button></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && list.length === 0 && <p className="text-muted p-3 mb-0">Kayıt yok.</p>}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="xl" scrollable>
        <Modal.Header closeButton><Modal.Title>{editId ? 'Kadastro kaydı düzenle' : 'Yeni kadastro kaydı'}</Modal.Title></Modal.Header>
        <Modal.Body>
          <KadastroForm properties={properties} users={users} caris={caris} editId={editId} onSuccess={onFormSuccess} onCancel={() => { setShowForm(false); setEditId(null) }} />
        </Modal.Body>
      </Modal>

      {detayId && <KadastroDetayModal cadastreId={detayId} onClose={onDetayClose} onRefresh={fetchList} />}
    </>
  )
}
