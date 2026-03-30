'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'
import PropertySaleForm from './PropertySaleForm'
import PropertySaleDetayModal from './PropertySaleDetayModal'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  TAPU_BEKLENIYOR: 'Tapu bekleniyor',
  TAPU_GERCEKLESTI: 'Tapu gerçekleşti',
  FATURA_KESILDI: 'Fatura kesildi',
  KISMI_TAHSIL_EDILDI: 'Kısmi tahsil',
  TAHSIL_EDILDI: 'Tahsil edildi',
  IPTAL: 'İptal',
}

function formatMoney(n: number, currency = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency, minimumFractionDigits: 2 }).format(n)
}

type PropertySaleRow = {
  id: string
  status: string
  satisBedeli: number
  currency: string
  tapuTarihi: string | null
  faturaKesimTarihi: string | null
  netAmount: number
  totalVat: number
  totalAmount: number
  paidAmount: number
  portfoyRef: string | null
  pesinTaksit: string
  property: { id: string; title: string; type: string; propertyType: string; status: string }
  cashCari: { id: string; name: string; vknTckn: string | null }
  defaultAccount: { id: string; name: string } | null
  invoice: { id: string; series: string | null; number: string | null; totalAmount: number; paidAmount: number; status: string } | null
  installments: { id: string; vadeTarihi: string; tutar: number; odendi: boolean }[]
}

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'tapu_desc', label: 'Tapu tarihi (yeniden eskiye)' },
  { value: 'tapu_asc', label: 'Tapu tarihi (eskiden yeniye)' },
  { value: 'created_desc', label: 'Kayıt tarihi (yeniden eskiye)' },
  { value: 'created_asc', label: 'Kayıt tarihi (eskiden yeniye)' },
  { value: 'amount_desc', label: 'Tutar (büyükten küçüğe)' },
  { value: 'amount_asc', label: 'Tutar (küçükten büyüğe)' },
]

export default function PropertySaleView() {
  const [list, setList] = useState<PropertySaleRow[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('') // debounce için yazılan
  const [sortBy, setSortBy] = useState('tapu_desc')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [properties, setProperties] = useState<{ id: string; title: string }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [accounts, setAccounts] = useState<{ id: string; name: string; type: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [detayId, setDetayId] = useState<string | null>(null)
  const [issueInvoiceId, setIssueInvoiceId] = useState<string | null>(null)

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (statusFilter) params.set('status', statusFilter)
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (sortBy) params.set('sort', sortBy)
    if (dateFrom) params.set('dateFrom', dateFrom)
    if (dateTo) params.set('dateTo', dateTo)
    fetch(`/api/finans/property-sales?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .catch(() => setList([]))
      .finally(() => setLoading(false))
  }

  // Arama için kısa gecikme (yazmayı bitirdikten ~400ms sonra arama)
  useEffect(() => {
    const t = setTimeout(() => setSearchQ(searchInput), 400)
    return () => clearTimeout(t)
  }, [searchInput])

  useEffect(() => { fetchList() }, [statusFilter, searchQ, sortBy, dateFrom, dateTo])
  useEffect(() => {
    fetch('/api/properties').then((r) => r.json()).then((d) => setProperties(Array.isArray(d) ? d : []))
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => setCaris(Array.isArray(d) ? d : []))
    fetch('/api/finans/accounts').then((r) => r.json()).then((d) => setAccounts(Array.isArray(d) ? d : []))
  }, [])

  const onFormSuccess = () => {
    setShowForm(false)
    setEditId(null)
    fetchList()
  }
  const onDetayClose = () => {
    setDetayId(null)
    setIssueInvoiceId(null)
    fetchList()
  }

  const handleIssueInvoice = (saleId: string) => {
    setIssueInvoiceId(saleId)
    fetch(`/api/finans/property-sales/${saleId}/issue-invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Fatura kesildi.')
        onDetayClose()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setIssueInvoiceId(null))
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <p className="text-muted small mb-3">
            Tapuda gerçekleşen taşınmaz satışlarına bağlı fatura ve tahsilat süreçleri. Satış kaydı oluşturup tapu sonrası fatura kesebilir, tahsilatları cari ve banka ile takip edebilirsiniz.
          </p>
          <div className="row g-2 align-items-end">
            <div className="col-12 col-md-3">
              <Form.Group className="mb-0">
                <Form.Label className="small">Ara (taşınmaz, alıcı, portföy)</Form.Label>
                <Form.Control
                  type="search"
                  placeholder="İsim veya portföy ref..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="form-control-sm"
                />
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Durum</Form.Label>
                <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} size="sm" style={{ minWidth: '100%' }}>
                  <option value="">Tümü</option>
                  {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Sırala</Form.Label>
                <Form.Select value={sortBy} onChange={(e) => setSortBy(e.target.value)} size="sm" style={{ minWidth: '100%' }}>
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Tapu tarihi (başlangıç)</Form.Label>
                <Form.Control type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} size="sm" />
              </Form.Group>
            </div>
            <div className="col-12 col-md-2">
              <Form.Group className="mb-0">
                <Form.Label className="small">Tapu tarihi (bitiş)</Form.Label>
                <Form.Control type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} size="sm" />
              </Form.Group>
            </div>
            <div className="col-12 col-md-1 text-md-end">
              <Button variant="outline-secondary" size="sm" onClick={() => { setSearchInput(''); setStatusFilter(''); setDateFrom(''); setDateTo(''); setSortBy('tapu_desc') }} title="Filtreleri temizle">
                Temizle
              </Button>
            </div>
            <div className="col-12 col-md-auto ms-md-auto">
              <Button variant="primary" size="sm" onClick={() => { setEditId(null); setShowForm(true) }}>+ Yeni Taşınmaz Satış</Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : list.length > 0 ? (
            <p className="text-muted small px-3 pt-2 mb-0">{list.length} kayıt listeleniyor</p>
          ) : null}
          {loading ? null : list.length > 0 ? (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Taşınmaz</th>
                    <th>Alıcı (Cari)</th>
                    <th className="text-end">Satış bedeli</th>
                    <th>Tapu tarihi</th>
                    <th>Durum</th>
                    <th>Fatura</th>
                    <th className="text-end">Toplam / Tahsilat</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="fw-medium">{r.property?.title ?? '—'}</span>
                        {r.portfoyRef && <span className="text-muted small ms-1">({r.portfoyRef})</span>}
                      </td>
                      <td>{r.cashCari?.name ?? '—'}</td>
                      <td className="text-end">{formatMoney(r.satisBedeli, r.currency)}</td>
                      <td>{r.tapuTarihi ? new Date(r.tapuTarihi).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>
                        <Badge
                          bg={
                            r.status === 'TAHSIL_EDILDI' ? 'success'
                              : r.status === 'IPTAL' ? 'danger'
                              : r.status === 'FATURA_KESILDI' || r.status === 'KISMI_TAHSIL_EDILDI' ? 'info'
                              : 'secondary'
                          }
                        >
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </td>
                      <td>
                        {r.invoice ? (
                          <a href={`/panel/finans/faturalar?highlight=${r.invoice.id}`} className="text-decoration-none">
                            {[r.invoice.series, r.invoice.number].filter(Boolean).join('/') || r.invoice.id.slice(-8)}
                          </a>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="text-end">
                        {r.invoice
                          ? `${formatMoney(r.paidAmount, r.currency)} / ${formatMoney(r.totalAmount, r.currency)}`
                          : '—'}
                      </td>
                      <td>
                        <Button size="sm" variant="outline-primary" className="me-1" onClick={() => setDetayId(r.id)}>Detay</Button>
                        {!r.invoice && r.status !== 'IPTAL' && (
                          <Button size="sm" variant="outline-success" className="me-1" onClick={() => handleIssueInvoice(r.id)}>Fatura Kes</Button>
                        )}
                        {(r.status === 'DRAFT' || r.status === 'TAPU_BEKLENIYOR') && (
                          <Button size="sm" variant="outline-secondary" onClick={() => { setEditId(r.id); setShowForm(true) }}>Düzenle</Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          ) : null}
          {!loading && list.length === 0 && (
            <p className="text-muted p-3 mb-0">
              {searchQ || statusFilter || dateFrom || dateTo ? 'Filtreye uygun kayıt yok. Filtreleri değiştirin veya temizleyin.' : 'Kayıt yok. "Yeni Taşınmaz Satış" ile ekleyin.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <Modal show={showForm} onHide={() => { setShowForm(false); setEditId(null) }} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>{editId ? 'Taşınmaz satış düzenle' : 'Yeni taşınmaz satış'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <PropertySaleForm
            properties={properties}
            caris={caris}
            accounts={accounts}
            editId={editId}
            onSuccess={onFormSuccess}
            onCancel={() => { setShowForm(false); setEditId(null) }}
          />
        </Modal.Body>
      </Modal>

      {detayId && (
        <PropertySaleDetayModal
          saleId={detayId}
          onClose={onDetayClose}
          onIssueInvoice={() => handleIssueInvoice(detayId)}
          issueLoading={issueInvoiceId === detayId}
        />
      )}
    </>
  )
}
