'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, Form, Modal, Table } from 'react-bootstrap'
import KiraTakipForm from './KiraTakipForm'
import KiraTakipDetayModal from './KiraTakipDetayModal'

function fmt(n: number, c = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: c, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

export default function KiraTakipView() {
  const [list, setList] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [leases, setLeases] = useState<any[]>([])

  const loadLeases = () => {
    fetch('/api/kira/kontratlar')
      .then((r) => r.json())
      .then((d) => {
        if (d?.error) throw new Error(d.error)
        const arr = Array.isArray(d) ? d : []
        const filtered = arr.filter((x: any) => ['ACTIVE', 'EXPIRING_SOON', 'RENEWAL_PENDING', 'TERMINATION_PENDING'].includes(String(x.status)))
        setLeases(filtered.length ? filtered : arr)
      })
      .catch(() => setLeases([]))
  }

  const fetchList = () => {
    setLoading(true)
    const p = new URLSearchParams()
    if (searchQ.trim()) p.set('q', searchQ.trim())
    if (statusFilter) p.set('status', statusFilter)
    fetch(`/api/kira/takip?${p.toString()}`)
      .then((r) => r.json()).then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 350)
    return () => clearTimeout(t)
  }, [searchInput])
  useEffect(() => { fetchList() }, [searchQ, statusFilter])
  useEffect(() => {
    fetch('/api/kira/takip/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    loadLeases()
  }, [])

  const onSaved = () => { setShowForm(false); fetchList(); fetch('/api/kira/takip/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetailClose = () => { setDetailId(null); fetchList(); fetch('/api/kira/takip/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>KİRALAMA TAKİP İŞLEMLERİ</strong> — Abonelik devirleri, kiracı tahsilatları, site aidat takibi ve kapanış checklist yönetimi.
          </p>
          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md"><Card className="border-success bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Aktif Sözleşmeler</div><div className="fw-bold">{stats.activeContracts}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-warning bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">30 Gün İçinde Bitecek</div><div className="fw-bold">{stats.endingSoon}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-info bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Yenileme Bekleyen</div><div className="fw-bold">{stats.renewalPending}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-secondary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">İptal/Biten</div><div className="fw-bold">{stats.endedContracts}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Gecikmeli Kira</div><div className="fw-bold">{stats.overdueRent}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-primary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Beklenen</div><div className="fw-bold">{fmt(stats.expectedThisMonth || 0)}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-primary bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Bu Ay Tahsil Edilen</div><div className="fw-bold">{fmt(stats.paidThisMonth || 0)}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-danger bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Gecikmiş Toplam</div><div className="fw-bold">{fmt(stats.overdueTotal || 0)}</div></Card.Body></Card></div>
              <div className="col-6 col-md"><Card className="border-success bg-light"><Card.Body className="py-2 px-3"><div className="small text-muted">Tahsilat Oranı</div><div className="fw-bold">%{stats.collectionRatePct ?? 0}</div></Card.Body></Card></div>
            </div>
          )}
          {stats?.topDelayedTenants?.length ? (
            <div className="small text-muted mb-3">
              <strong>En çok geciken kiracılar:</strong>{' '}
              {stats.topDelayedTenants.map((x: any) => `${x.tenantName} (${x.delayDays} gün, ${fmt(x.remainingAmount || 0)})`).join(' | ')}
            </div>
          ) : null}
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3"><Form.Label className="small">Ara</Form.Label><Form.Control size="sm" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Sözleşme, taşınmaz, kiracı..." /></div>
            <div className="col-12 col-md-2"><Form.Label className="small">Durum</Form.Label><Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">Tümü</option><option value="ACTIVE">ACTIVE</option><option value="ENDED">ENDED</option></Form.Select></div>
            <div className="col-12 col-md-1"><Button size="sm" variant="outline-secondary" onClick={() => { setSearchInput(''); setStatusFilter('') }}>Temizle</Button></div>
            <div className="col-12 col-md-auto ms-md-auto"><Button size="sm" onClick={() => { loadLeases(); setShowForm(true) }}>+ Takip Kaydı Aç</Button></div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead><tr><th>Taşınmaz</th><th>Sözleşme</th><th>Kiralayan</th><th>Kiracı</th><th>Dönem</th><th>Durum</th><th>Alarm</th><th></th></tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.property?.title || '—'}</td>
                      <td>{r.leaseContract?.contractNo || '—'}</td>
                      <td>{r.landlordCari?.name || '—'}</td>
                      <td>{r.tenantCari?.name || '—'}</td>
                      <td>{new Date(r.leaseStartDate).toLocaleDateString('tr-TR')} - {new Date(r.leaseEndDate).toLocaleDateString('tr-TR')}</td>
                      <td><Badge bg={r.status === 'ACTIVE' ? 'success' : 'secondary'}>{r.status}</Badge></td>
                      <td>{r.alerts?.length ? <span className="text-danger">{r.alerts.join(', ')}</span> : '—'}</td>
                      <td><Button size="sm" variant="outline-primary" onClick={() => setDetailId(r.id)}>Detay</Button></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && list.length === 0 && <p className="text-muted p-3 mb-0">Kayıt yok.</p>}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => setShowForm(false)} size="lg">
        <Modal.Header closeButton><Modal.Title>Kiralama Takip Kaydı Aç</Modal.Title></Modal.Header>
        <Modal.Body><KiraTakipForm leases={leases} onRefreshLeases={loadLeases} onSuccess={onSaved} onCancel={() => setShowForm(false)} /></Modal.Body>
      </Modal>

      {detailId && <KiraTakipDetayModal trackingId={detailId} onClose={onDetailClose} onRefresh={fetchList} />}
    </>
  )
}
