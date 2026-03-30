'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import OzelValuationForm from './OzelValuationForm'
import OzelValuationDetayModal from './OzelValuationDetayModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep alındı',
  ASSIGNED: 'Sorumlu atandı',
  IN_PROGRESS: 'Süreçte',
  WAITING_INFO: 'Bilgi bekleniyor',
  COMPLETED: 'Tamamlandı',
  REPORT_READY: 'Rapor hazır',
  DELIVERED: 'Teslim edildi',
  CANCELLED: 'İptal',
}

const PAYMENT_LABELS: Record<string, string> = {
  PAYMENT_NOT_REQUIRED: 'Ücret yok',
  PAYMENT_PENDING: 'Beklemede',
  INVOICED: 'Faturalandı',
  PAID: 'Ödendi',
}

const SORT_OPTIONS = [
  { value: 'request_desc', label: 'Talep tarihi (yeniden eskiye)' },
  { value: 'request_asc', label: 'Talep tarihi (eskiden yeniye)' },
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'deadline_asc', label: 'Son teslim (yakına)' },
]

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type Row = {
  id: string
  propertyId: string
  requestedByType: string
  requestDate: string
  deadline: string | null
  status: string
  paymentStatus: string
  priority: string
  valuationAmount: number | null
  totalFee: number | null
  hasDocument: boolean
  property: { id: string; title: string; city: string | null }
  cashCari: { id: string; name: string } | null
  customer: { id: string; adSoyad: string | null; firmaAdi: string | null } | null
  malikAdi: string | null
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
}

function requesterLabel(r: Row): string {
  if (r.requestedByType === 'CARI' && r.cashCari?.name) return r.cashCari.name
  if ((r.requestedByType === 'CUSTOMER' || r.requestedByType === 'MALIK') && r.customer) return [r.customer.firmaAdi, r.customer.adSoyad].filter(Boolean).join(' / ') || '—'
  if (r.requestedByType === 'MALIK' && r.malikAdi?.trim()) return r.malikAdi.trim()
  return '—'
}

export default function OzelValuationView() {
  const [list, setList] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')
  const [sortBy, setSortBy] = useState('request_desc')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [customers, setCustomers] = useState<{ id: string; adSoyad: string | null; firmaAdi: string | null }[]>([])
  const [users, setUsers] = useState<{ id: string; firstName: string | null; lastName: string | null; email: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (paymentFilter) params.set('paymentStatus', paymentFilter)
    if (sortBy) params.set('sort', sortBy)
    fetch(`/api/ekspertiz/private-valuations?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 400)
    return () => clearTimeout(t)
  }, [searchInput])
  useEffect(() => { fetchList() }, [searchQ, statusFilter, paymentFilter, sortBy])
  const refetchCaris = () => fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
  useEffect(() => {
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    refetchCaris()
    fetch('/api/customers').then((r) => r.json()).then((d) => setCustomers(Array.isArray(d) ? d : []))
    fetch('/api/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList() }
  const onDetayClose = () => { setDetayId(null); fetchList() }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            Banka ekspertizinden ayrı olarak şirketin yürüttüğü özel değerleme talepleri. Talep oluşturma, sorumlu atama, süreç takibi, ücret/fatura ve rapor PDF yönetimi.
          </p>
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, talep eden, bölge)</Form.Label>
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
                <Form.Label className="small">Ödeme durumu</Form.Label>
                <Form.Select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)} size="sm">
                  <option value="">Tümü</option>
                  {Object.entries(PAYMENT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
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
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setPaymentFilter(''); setSortBy('request_desc') }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto">
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Talep</Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && list.length > 0 && <p className="text-muted small px-3 pt-2 mb-0">{list.length} talep</p>}
          {!loading && list.length > 0 && (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Taşınmaz</th>
                    <th>Talep eden</th>
                    <th>Talep tarihi</th>
                    <th>Son teslim</th>
                    <th>Durum</th>
                    <th>Ödeme</th>
                    <th>Sorumlu</th>
                    <th className="text-end">Değer / Ücret</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><span className="fw-medium">{r.property?.title ?? '—'}</span></td>
                      <td>{requesterLabel(r)}</td>
                      <td>{new Date(r.requestDate).toLocaleDateString('tr-TR')}</td>
                      <td>{r.deadline ? new Date(r.deadline).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge bg={r.status === 'DELIVERED' ? 'success' : r.status === 'CANCELLED' ? 'danger' : r.status === 'REPORT_READY' || r.status === 'COMPLETED' ? 'info' : 'secondary'}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                        {r.priority === 'acil' && <Badge bg="warning" className="ms-1">Acil</Badge>}
                      </td>
                      <td><Badge bg={r.paymentStatus === 'PAID' ? 'success' : 'secondary'}>{PAYMENT_LABELS[r.paymentStatus] ?? r.paymentStatus}</Badge></td>
                      <td>{r.assignedUser ? [r.assignedUser.firstName, r.assignedUser.lastName].filter(Boolean).join(' ') : '—'}</td>
                      <td className="text-end">{r.valuationAmount != null ? formatMoney(r.valuationAmount) : '—'} {r.totalFee != null && <>/ {formatMoney(r.totalFee)}</>}</td>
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
              {searchQ || statusFilter || paymentFilter ? 'Filtreye uygun kayıt yok.' : 'Kayıt yok. "Yeni Talep" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="xl" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Talep düzenle' : 'Yeni özel değerleme talebi'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <OzelValuationForm
            properties={properties}
            caris={caris}
            customers={customers}
            users={users}
            editId={editId}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
            onCariRefetch={refetchCaris}
          />
        </Modal.Body>
      </Modal>

      {detayId && <OzelValuationDetayModal requestId={detayId} onClose={onDetayClose} onRefresh={fetchList} />}
    </>
  )
}
