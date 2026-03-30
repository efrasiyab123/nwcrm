'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, Form, Modal, Table } from 'react-bootstrap'
import KontratForm from './KontratForm'
import KontratDetayModal from './KontratDetayModal'
import AddCariModal from '../../../finans/components/AddCariModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  ACTIVE: 'Aktif',
  EXPIRING_SOON: 'Süresi Yaklaşıyor',
  RENEWAL_PENDING: 'Yenileme Bekliyor',
  TERMINATION_PENDING: 'Fesih Bekliyor',
  TERMINATED: 'Feshedildi',
  CANCELLED: 'İptal',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

export default function KontratlarView() {
  const [list, setList] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [searchInput, setSearchInput] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [expiredOnly, setExpiredOnly] = useState(false)
  const [sortBy, setSortBy] = useState('created_desc')
  const [properties, setProperties] = useState<any[]>([])
  const [caris, setCaris] = useState<any[]>([])
  const [users, setUsers] = useState<any[]>([])
  const [accounts, setAccounts] = useState<any[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [showAddCari, setShowAddCari] = useState(false)
  const [addCariTarget, setAddCariTarget] = useState<'landlord' | 'tenant' | null>(null)
  const [newCariIdForLandlord, setNewCariIdForLandlord] = useState<string | null>(null)
  const [newCariIdForTenant, setNewCariIdForTenant] = useState<string | null>(null)

  const refetchCaris = () => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }

  const handleAddCariSuccess = (created?: { id: string; name: string }) => {
    refetchCaris()
    if (created?.id) {
      if (addCariTarget === 'landlord') setNewCariIdForLandlord(created.id)
      if (addCariTarget === 'tenant') setNewCariIdForTenant(created.id)
    }
    setShowAddCari(false)
    setAddCariTarget(null)
  }

  const fetchList = () => {
    setLoading(true)
    const p = new URLSearchParams()
    if (searchQ.trim()) p.set('q', searchQ.trim())
    if (statusFilter) p.set('status', statusFilter)
    if (expiredOnly) p.set('expiredOnly', '1')
    if (sortBy) p.set('sort', sortBy)
    fetch(`/api/kira/kontratlar?${p.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 350)
    return () => clearTimeout(t)
  }, [searchInput])
  useEffect(() => { fetchList() }, [searchQ, statusFilter, sortBy, expiredOnly])

  useEffect(() => {
    fetch('/api/kira/kontratlar/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
    fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList(); fetch('/api/kira/kontratlar/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetailClose = () => { setDetailId(null); fetchList(); fetch('/api/kira/kontratlar/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3"><strong>KİRALAMA SÖZLEŞMELERİ MODÜLÜ</strong> — Süre takibi, artış yönetimi, tahakkuk/tahsilat ve PDF arşivi.</p>
          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md"><Card className="border-success bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Aktif</div><div className="fw-bold">{stats.aktif}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-warning bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">30 Gün İçinde Bitecek</div><div className="fw-bold">{stats.bitecek30}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-info bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Yenileme Bekleyen</div><div className="fw-bold">{stats.yenilemeBekleyen}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-secondary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">İptal/Fesih</div><div className="fw-bold">{stats.iptal}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Gecikmeli Kira</div><div className="fw-bold">{stats.gecikmeliKira}</div></Card.Body></Card></div>
            </div>
          )}
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3"><Form.Label className="small">Ara</Form.Label><Form.Control size="sm" type="search" placeholder="Sözleşme no, taşınmaz..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} /></div>
            <div className="col-12 col-md-2"><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Tümü</option>{Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></div>
            <div className="col-12 col-md-2"><Form.Label className="small">Sırala</Form.Label><Form.Select size="sm" value={sortBy} onChange={(e) => setSortBy(e.target.value)}><option value="created_desc">Kayıt (yeniden eskiye)</option><option value="start_desc">Başlangıç (yeniden eskiye)</option><option value="end_asc">Bitiş (yakın olan önce)</option></Form.Select></div>
            <div className="col-12 col-md-2 d-flex gap-1">
              <Button size="sm" variant={expiredOnly ? 'warning' : 'outline-warning'} onClick={() => setExpiredOnly((x) => !x)}>Süresi Bitenler</Button>
              <Button size="sm" variant="outline-secondary" onClick={() => { setSearchInput(''); setStatusFilter(''); setSortBy('created_desc'); setExpiredOnly(false) }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto"><Button size="sm" variant="primary" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Sözleşme</Button></div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead><tr><th>Sözleşme No</th><th>Taşınmaz</th><th>Kiralayan</th><th>Kiracı</th><th>Başlangıç</th><th>Bitiş</th><th>Durum</th><th className="text-end">Aylık Kira</th><th>PDF</th><th></th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.contractNo}</td>
                      <td>{r.property?.title ?? '—'}</td>
                      <td>{r.landlordCari?.name ?? '—'}</td>
                      <td>{r.tenantCari?.name ?? '—'}</td>
                      <td>{new Date(r.startDate).toLocaleDateString('tr-TR')}</td>
                      <td>{new Date(r.endDate).toLocaleDateString('tr-TR')}</td>
                      <td><Badge bg={r.status === 'ACTIVE' ? 'success' : r.status === 'EXPIRING_SOON' || r.status === 'RENEWAL_PENDING' ? 'warning' : 'secondary'}>{STATUS_LABELS[r.status] ?? r.status}</Badge></td>
                      <td className="text-end">{formatMoney(r.monthlyRent, r.currency)}</td>
                      <td>{r.hasDocument ? <span className="text-success">Var</span> : <span className="text-warning">Yok</span>}</td>
                      <td><Button size="sm" variant="outline-primary" className="me-1" onClick={() => setDetailId(r.id)}>Detay</Button><Button size="sm" variant="outline-secondary" onClick={() => { setEditId(r.id); setShowForm(true) }}>Düzenle</Button></td>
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
        <Modal.Header closeButton><Modal.Title>{editId ? 'Sözleşme Düzenle' : 'Yeni Sözleşme'}</Modal.Title></Modal.Header>
        <Modal.Body>
          <KontratForm
            properties={properties}
            caris={caris}
            users={users}
            accounts={accounts}
            editId={editId}
            onOpenAddCari={(target) => { setAddCariTarget(target); setShowAddCari(true) }}
            newCariIdForLandlord={newCariIdForLandlord}
            newCariIdForTenant={newCariIdForTenant}
            onConsumeNewCariLandlord={() => setNewCariIdForLandlord(null)}
            onConsumeNewCariTenant={() => setNewCariIdForTenant(null)}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
          />
        </Modal.Body>
      </Modal>

      {detailId && <KontratDetayModal contractId={detailId} onClose={onDetailClose} onRefresh={fetchList} />}
      <AddCariModal show={showAddCari} onHide={() => { setShowAddCari(false); setAddCariTarget(null) }} onSuccess={handleAddCariSuccess} />
    </>
  )
}
