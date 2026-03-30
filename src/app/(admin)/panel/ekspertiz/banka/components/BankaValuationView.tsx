'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import ValuationForm from './ValuationForm'
import ValuationDetayModal from './ValuationDetayModal'

const STATUS_LABELS: Record<string, string> = {
  TASLAK: 'Taslak',
  ONAYLANDI: 'Onaylandı',
  GECERLI: 'Geçerli',
  SURESI_DOLDU: 'Süresi doldu',
}

const SORT_OPTIONS = [
  { value: 'report_desc', label: 'Rapor tarihi (yeniden eskiye)' },
  { value: 'report_asc', label: 'Rapor tarihi (eskiden yeniye)' },
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'amount_desc', label: 'Değer (büyükten küçüğe)' },
  { value: 'amount_asc', label: 'Değer (küçükten büyüğe)' },
]

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(n)
}

type ValuationRow = {
  id: string
  propertyId: string
  bankName: string
  valuationCompany: string | null
  reportNo: string | null
  reportDate: string
  expiryDate: string | null
  valuationAmount: number
  currency: string
  ltvRatio: number | null
  status: string
  hasDocument: boolean
  property: { id: string; title: string; address: string | null; city: string | null }
}

export default function BankaValuationView() {
  const [list, setList] = useState<ValuationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortBy, setSortBy] = useState('report_desc')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (statusFilter) params.set('status', statusFilter)
    if (sortBy) params.set('sort', sortBy)
    fetch(`/api/ekspertiz/valuations?${params.toString()}`)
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
  useEffect(() => { fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : [])) }, [])

  const onFormSuccess = () => { setShowForm(false); setEditId(null); fetchList() }
  const onDetayClose = () => { setDetayId(null); fetchList() }

  const isExpired = (expiryDate: string | null) => expiryDate && new Date(expiryDate) < new Date()

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            Banka veya lisanslı ekspertiz firmalarına ait taşınmaz değerleme raporlarını kaydedin. Aynı taşınmaz için birden fazla rapor tutulabilir; satış fiyatı ile karşılaştırma ve LTV hesaplaması yapılır.
          </p>
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, banka, rapor no)</Form.Label>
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
            <div className="col-12 col-md-2">
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setSortBy('report_desc') }}>Temizle</Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto">
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Değerleme</Button>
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
                    <th>Taşınmaz</th>
                    <th>Banka / Firma</th>
                    <th>Rapor no</th>
                    <th>Rapor tarihi</th>
                    <th>Bitiş tarihi</th>
                    <th className="text-end">Ekspertiz değeri</th>
                    <th>LTV %</th>
                    <th>Durum</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td><span className="fw-medium">{r.property?.title ?? '—'}</span></td>
                      <td>{r.bankName}{r.valuationCompany ? ` / ${r.valuationCompany}` : ''}</td>
                      <td>{r.reportNo ?? '—'}</td>
                      <td>{new Date(r.reportDate).toLocaleDateString('tr-TR')}</td>
                      <td>
                        {r.expiryDate ? new Date(r.expiryDate).toLocaleDateString('tr-TR') : '—'}
                        {isExpired(r.expiryDate) && <Badge bg="danger" className="ms-1">Süresi doldu</Badge>}
                      </td>
                      <td className="text-end">{formatMoney(r.valuationAmount, r.currency)}</td>
                      <td>{r.ltvRatio != null ? `%${r.ltvRatio}` : '—'}</td>
                      <td>
                        <Badge bg={r.status === 'SURESI_DOLDU' ? 'danger' : r.status === 'GECERLI' ? 'success' : r.status === 'ONAYLANDI' ? 'info' : 'secondary'}>
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </td>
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
              {searchQ || statusFilter ? 'Filtreye uygun kayıt yok.' : 'Kayıt yok. "Yeni Değerleme" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Değerleme düzenle' : 'Yeni banka değerleme'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <ValuationForm properties={properties} editId={editId} onSuccess={onFormSuccess} onCancel={() => { setShowForm(false); setEditId(null) }} />
        </Modal.Body>
      </Modal>

      {detayId && <ValuationDetayModal valuationId={detayId} onClose={onDetayClose} onRefresh={fetchList} />}
    </>
  )
}
