'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import MirasIntikalForm from './MirasIntikalForm'
import MirasIntikalDetayModal from './MirasIntikalDetayModal'
import AddCariModal from '../../../finans/components/AddCariModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  DEATH_RECORDED: 'Ölüm kaydedildi',
  VERASET_PENDING: 'Veraset Bekleniyor',
  VERASET_COMPLETED: 'Veraset ilamı alındı',
  TAX_DECLARED: 'Vergi Beyanı Yapıldı',
  TAX_PAID: 'Vergi Ödendi',
  TAPU_PENDING: 'Tapu İşlemi Bekleniyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Row = {
  id: string
  propertyId: string
  intikalDosyaNo: string | null
  deathDate: string | null
  processStartDate: string | null
  status: string
  heirCount: number
  hasDocument: boolean
  property: { id: string; title: string }
  deceasedCari: { id: string; name: string }
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
}

type Stats = { acikDosya: number; buYilTamamlanan: number; vergiToplam: number; belgeEksik: number; ortalamaSure: number | null }

const SORT_OPTIONS = [
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'death_desc', label: 'Ölüm tarihi (yeniden eskiye)' },
  { value: 'death_asc', label: 'Ölüm tarihi (eskiden yeniye)' },
  { value: 'process_desc', label: 'Süreç başlangıç (yeniden eskiye)' },
]

export default function MirasIntikalView() {
  const [list, setList] = useState<Row[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('created_desc')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string; phone?: string; vknTckn?: string }[]>([])
  const [users, setUsers] = useState<{ id: string; firstName: string | null; lastName: string | null; email: string }[]>([])
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)
  const [showAddCari, setShowAddCari] = useState(false)
  const [addCariFor, setAddCariFor] = useState<'deceased' | 'heir' | null>(null)
  const [newCariIdForForm, setNewCariIdForForm] = useState<string | null>(null)
  const [newCariIdForHeir, setNewCariIdForHeir] = useState<string | null>(null)
  const [addCariForHeirRowId, setAddCariForHeirRowId] = useState<string | null>(null)

  const refetchCaris = () => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  }

  const handleAddCariSuccess = (created?: { id: string; name: string }) => {
    refetchCaris()
    if (created?.id) {
      if (addCariFor === 'deceased') setNewCariIdForForm(created.id)
      if (addCariFor === 'heir') setNewCariIdForHeir(created.id)
    }
    setShowAddCari(false)
    setAddCariFor(null)
  }

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (sortBy) params.set('sort', sortBy)
    fetch(`/api/tapu/miras-intikal?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 400)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => { fetchList() }, [searchQ, statusFilter, sortBy])
  useEffect(() => {
    fetch('/api/tapu/miras-intikal/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)).catch(() => {})
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
    fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList(); fetch('/api/tapu/miras-intikal/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }
  const onDetayClose = () => { setDetayId(null); fetchList(); fetch('/api/tapu/miras-intikal/stats').then((r) => r.json()).then((d) => !d.error && setStats(d)) }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            <strong>MİRAS İNTİKAL İŞLEMLERİ</strong> — Ölüm sonrası taşınmaz intikal süreçleri: adliye, noter, vergi dairesi, belediye ve tapu takibi. Vefat eden malik ve mirasçı cariler ile ilişkili.
          </p>

          {stats && (
            <div className="row g-2 mb-3">
              <div className="col-6 col-md">
                <Card className="border-primary bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Açık dosya</div>
                    <div className="fw-bold">{stats.acikDosya}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-success bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Bu yıl tamamlanan</div>
                    <div className="fw-bold">{stats.buYilTamamlanan}</div>
                  </Card.Body>
                </Card>
              </div>
              <div className="col-6 col-md">
                <Card className="border-warning bg-light">
                  <Card.Body className="py-2 px-3">
                    <div className="small text-muted">Vergi toplamı</div>
                    <div className="fw-bold">{formatMoney(stats.vergiToplam)}</div>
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
                    <div className="fw-bold">{stats.ortalamaSure != null ? `${stats.ortalamaSure} gün` : '—'}</div>
                  </Card.Body>
                </Card>
              </div>
            </div>
          )}

          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, vefat eden, dosya no)</Form.Label>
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
                <Form.Label className="small">Sırala</Form.Label>
                <Form.Select value={sortBy} onChange={(e) => setSortBy(e.target.value)} size="sm">
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-1">
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setSortBy('created_desc') }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto">
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni İntikal Kaydı</Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && <p className="text-muted small px-3 pt-2 mb-0">{list.length} kayıt</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Dosya no</th>
                    <th>Taşınmaz</th>
                    <th>Vefat eden (malik)</th>
                    <th>Ölüm tarihi</th>
                    <th>Durum</th>
                    <th>Sorumlu</th>
                    <th>Mirasçı</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td className="text-nowrap">{r.intikalDosyaNo ?? '—'}</td>
                      <td><span className="fw-medium">{r.property?.title ?? '—'}</span></td>
                      <td>{r.deceasedCari?.name ?? '—'}</td>
                      <td>{r.deathDate ? new Date(r.deathDate).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge bg={r.status === 'COMPLETED' ? 'success' : r.status === 'CANCELLED' ? 'danger' : 'secondary'}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </td>
                      <td>{r.assignedUser ? [r.assignedUser.firstName, r.assignedUser.lastName].filter(Boolean).join(' ') : '—'}</td>
                      <td>{r.heirCount ?? 0}</td>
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
              {searchQ || statusFilter ? 'Filtreye uygun kayıt yok.' : 'Kayıt yok. "Yeni İntikal Kaydı" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="lg" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'İntikal düzenle' : 'Yeni intikal kaydı'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <MirasIntikalForm
            properties={properties}
            caris={caris}
            users={users}
            accounts={accounts}
            editId={editId}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
            onOpenAddCari={() => { setAddCariFor('deceased'); setShowAddCari(true) }}
            newCariIdForForm={newCariIdForForm}
            onConsumeNewCari={() => setNewCariIdForForm(null)}
            onOpenAddCariForHeir={(heirId) => { setAddCariFor('heir'); setAddCariForHeirRowId(heirId); setShowAddCari(true) }}
            newCariIdForHeir={newCariIdForHeir}
            newCariIdForHeirRowId={addCariForHeirRowId}
            onConsumeNewCariForHeir={() => { setNewCariIdForHeir(null); setAddCariForHeirRowId(null) }}
          />
        </Modal.Body>
      </Modal>

      {detayId && (
        <MirasIntikalDetayModal
          inheritanceId={detayId}
          onClose={onDetayClose}
          onRefresh={fetchList}
          caris={caris}
          onOpenAddCari={() => { setAddCariFor('heir'); setShowAddCari(true) }}
          newCariIdForHeir={newCariIdForHeir}
          onConsumeNewCariForHeir={() => setNewCariIdForHeir(null)}
        />
      )}

      <AddCariModal show={showAddCari} onHide={() => { setShowAddCari(false); setAddCariFor(null) }} onSuccess={handleAddCariSuccess} />
    </>
  )
}
