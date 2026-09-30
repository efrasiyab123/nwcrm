'use client'

import { useSession } from 'next-auth/react'

import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, Col, Dropdown, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import OzelReportEditor from './OzelReportEditor'
import CustomerPickerModal, { customerDisplayLabel, type CustomerOption } from './CustomerPickerModal'
import BulkPdfDownloadModal from './BulkPdfDownloadModal'
import OzelValuationSummaryModal from './OzelValuationSummaryModal'
import {
  SPK_ACTIVE_STATUSES,
  SPK_DONE_STATUSES,
  SPK_STATUS_LABELS,
  SPK_WORKFLOW_STATUSES,
  confirmDeleteReport,
  normalizeWorkflowStatus,
  workflowStatusBadgeBg,
} from './ozel-valuation-helpers'
import type { SpkWorkflowStatus } from '@/lib/spk-valuation-status'

type Row = {
  id: string
  propertyId: string | null
  propertyLabel: string | null
  requestDate: string
  scheduledDate: string | null
  status: string
  reportNo: string | null
  unitLabel: string | null
  propertyNature: string | null
  hasDocument: boolean
  property: { id: string; title: string; city: string | null } | null
  customer: { id: string; adSoyad: string | null; firmaAdi: string | null } | null
  assignedUser: { id: string; firstName: string | null; lastName: string | null } | null
  parentRequest: { id: string; unitLabel: string | null; reportNo: string | null } | null
}

type ListTab = 'all' | 'active' | 'scheduled' | 'done' | 'archive'

function propertyTitle(r: Row): string {
  return r.propertyLabel?.trim() || r.property?.title || '—'
}

function statusBadgeBg(status: string): string {
  return workflowStatusBadgeBg(status)
}

export default function OzelValuationView() {
  const { data: session } = useSession()
  const canManageOffice = ['admin', 'superadmin', 'broker'].includes((session?.user?.role || '').toLowerCase())
  const [list, setList] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQ, setSearchQ] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [selectedCustomerId, setSelectedCustomerId] = useState('')
  const [selectedCustomerLabel, setSelectedCustomerLabel] = useState('')
  const [showCustomerPicker, setShowCustomerPicker] = useState(false)
  const [tab, setTab] = useState<ListTab>('all')
  const [users, setUsers] = useState<{ id: string; firstName: string | null; lastName: string | null; email: string }[]>([])
  const [editorId, updateEditorId] = useState<string | null | 'new'>(null)
  const setEditorId = (id: string | null) => {
    updateEditorId(id)
    const url = new URL(window.location.href)
    if (id && id !== 'new') url.searchParams.set('requestId', id)
    else url.searchParams.delete('requestId')
    window.history.replaceState(null, '', url.pathname + url.search)
  }
  useEffect(() => { const id = new URLSearchParams(window.location.search).get('requestId'); if (id) setEditorId(id) }, [])
  const [actionId, setActionId] = useState<string | null>(null)

  const [sortKey, setSortKey] = useState<'property' | 'customer' | 'unit' | 'request' | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [showBulkDownload, setShowBulkDownload] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [showSummary, setShowSummary] = useState(false)

  const toggleSort = (key: 'property' | 'customer' | 'unit' | 'request') => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const sortIndicator = (key: 'property' | 'customer' | 'unit' | 'request') =>
    sortKey === key ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''

  const fetchList = () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (searchQ.trim()) params.set('q', searchQ.trim())
    if (selectedCustomerId) params.set('customerId', selectedCustomerId)
    if (tab === 'archive') params.set('archiveOnly', 'true')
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

  useEffect(() => {
    fetchList()
  }, [searchQ, selectedCustomerId, tab])

  useEffect(() => {
    fetch('/api/users')
      .then((r) => r.json())
      .then((d) => setUsers(Array.isArray(d) ? d : []))
  }, [])

  const filtered = useMemo(() => {
    const now = new Date()
    if (tab === 'archive') return list
    return list.filter((r) => {
      if (r.status === 'ARCHIVED') return false
      if (tab === 'active') return SPK_ACTIVE_STATUSES.includes(r.status as (typeof SPK_ACTIVE_STATUSES)[number])
      if (tab === 'done') return SPK_DONE_STATUSES.includes(r.status as (typeof SPK_DONE_STATUSES)[number])
      if (tab === 'scheduled') {
        return (
          r.scheduledDate &&
          new Date(r.scheduledDate) >= now &&
          SPK_ACTIVE_STATUSES.includes(r.status as (typeof SPK_ACTIVE_STATUSES)[number])
        )
      }
      return true
    })
  }, [list, tab])

  const sortedFiltered = useMemo(() => {
    if (!sortKey) return filtered
    const rows = [...filtered]
    const getVal = (r: Row): string => {
      if (sortKey === 'property') return propertyTitle(r)
      if (sortKey === 'customer') return customerDisplayLabel(r.customer)
      if (sortKey === 'unit') return r.unitLabel || r.parentRequest?.unitLabel || ''
      return r.requestDate || ''
    }
    rows.sort((a, b) => {
      const cmp = getVal(a).localeCompare(getVal(b), 'tr', { sensitivity: 'base' })
      return sortDir === 'asc' ? cmp : -cmp
    })
    return rows
  }, [filtered, sortKey, sortDir])

  const bulkRequestIds = useMemo(() => sortedFiltered.map((r) => r.id), [sortedFiltered])

  const selectedIdList = useMemo(() => sortedFiltered.filter((r) => selectedIds.has(r.id)).map((r) => r.id), [sortedFiltered, selectedIds])

  const allVisibleSelected = sortedFiltered.length > 0 && sortedFiltered.every((r) => selectedIds.has(r.id))

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        sortedFiltered.forEach((r) => next.delete(r.id))
        return next
      })
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev)
        sortedFiltered.forEach((r) => next.add(r.id))
        return next
      })
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const stats = useMemo(() => {
    const now = new Date()
    const visible = list.filter((r) => r.status !== 'ARCHIVED')
    return {
      total: visible.length,
      active: visible.filter((r) => SPK_ACTIVE_STATUSES.includes(r.status as (typeof SPK_ACTIVE_STATUSES)[number])).length,
      scheduled: visible.filter(
        (r) =>
          r.scheduledDate &&
          new Date(r.scheduledDate) >= now &&
          SPK_ACTIVE_STATUSES.includes(r.status as (typeof SPK_ACTIVE_STATUSES)[number])
      ).length,
      done: visible.filter((r) => SPK_DONE_STATUSES.includes(r.status as (typeof SPK_DONE_STATUSES)[number])).length,
    }
  }, [list])

  const duplicateReport = async (id: string) => {
    if (
      !window.confirm(
        'Tüm form bilgileri ve yüklenen fotoğraf/belgeler eksiksiz kopyalanır. Yeni rapor taslak olarak açılır. Devam edilsin mi?'
      )
    ) {
      return
    }
    const unitAnswer = window.prompt(
      'Birim etiketi (isteğe bağlı — aynı binada farklı daire için, boş bırakabilirsiniz):',
      ''
    )
    const unitLabel = unitAnswer === null ? undefined : unitAnswer.trim()
    setActionId(id)
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ unitLabel, copyDocuments: true }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      const docMsg = d.documentsCopied > 0 ? ` (${d.documentsCopied} belge/fotoğraf)` : ''
      toast.success(`Rapor kopyalandı${docMsg}.`)
      setEditorId(d.id)
      fetchList()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kopyalama hatası')
    } finally {
      setActionId(null)
    }
  }

  const archiveReport = async (id: string) => {
    if (!window.confirm('Bu rapor arşive taşınacak. Listeden gizlenir; Arşiv sekmesinden erişebilirsiniz. Devam edilsin mi?')) return
    setActionId(id)
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'ARCHIVED' }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Rapor arşive alındı.')
      fetchList()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Arşivleme hatası')
    } finally {
      setActionId(null)
    }
  }

  const restoreReport = async (id: string) => {
    setActionId(id)
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'DRAFT' }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Rapor arşivden çıkarıldı.')
      setTab('all')
      fetchList()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Geri yükleme hatası')
    } finally {
      setActionId(null)
    }
  }

  const updateStatus = async (id: string, status: SpkWorkflowStatus) => {
    setActionId(id)
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      setList((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)))
      toast.success('Durum güncellendi.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Durum güncellenemedi')
    } finally {
      setActionId(null)
    }
  }

  const deleteReport = async (r: Row) => {
    if (!confirmDeleteReport(propertyTitle(r))) return
    setActionId(r.id)
    try {
      const res = await fetch(`/api/ekspertiz/private-valuations/${r.id}`, { method: 'DELETE' })
      const d = await res.json()
      if (d.error) throw new Error(d.error)
      toast.success('Rapor silindi.')
      fetchList()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Silme hatası')
    } finally {
      setActionId(null)
    }
  }

  const onCustomerFilter = (c: CustomerOption) => {
    setSelectedCustomerId(c.id)
    setSelectedCustomerLabel(customerDisplayLabel(c))
  }

  if (editorId !== null) {
    return (
      <OzelReportEditor
        reportId={editorId === 'new' ? null : editorId}
        users={users}
        onBack={() => {
          setEditorId(null)
          fetchList()
        }}
        onSaved={(id) => {
          setEditorId(id)
          fetchList()
        }}
        onDeleted={() => {
          setEditorId(null)
          fetchList()
        }}
      />
    )
  }

  return (
    <>
      <Row className="g-3 mb-3">
        {[
          { label: 'Toplam rapor', value: stats.total, cls: 'text-primary' },
          { label: 'Devam eden', value: stats.active, cls: 'text-warning' },
          { label: 'Planlanan inceleme', value: stats.scheduled, cls: 'text-info' },
          { label: 'Tamamlanan', value: stats.done, cls: 'text-success' },
        ].map((s) => (
          <Col key={s.label} xs={6} md={3}>
            <Card className="h-100">
              <Card.Body className="py-3">
                <div className="text-muted small">{s.label}</div>
                <div className={`fs-4 fw-semibold ${s.cls}`}>{s.value}</div>
              </Card.Body>
            </Card>
          </Col>
        ))}
      </Row>

      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between">
            <div className="d-flex flex-wrap gap-2 align-items-center flex-grow-1">
              <Form.Control
                type="search"
                placeholder="Ara (taşınmaz, müşteri, ada, parsel, rapor no...)"
                size="sm"
                style={{ maxWidth: 260 }}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Button size="sm" variant="outline-secondary" onClick={() => setShowCustomerPicker(true)}>
                {selectedCustomerId ? `Müşteri: ${selectedCustomerLabel}` : 'Müşteri filtrele'}
              </Button>
              {selectedCustomerId && (
                <Button
                  size="sm"
                  variant="link"
                  className="text-muted p-0"
                  onClick={() => {
                    setSelectedCustomerId('')
                    setSelectedCustomerLabel('')
                  }}
                >
                  Filtreyi kaldır
                </Button>
              )}
              <div className="btn-group btn-group-sm flex-wrap">
                {(
                  [
                    ['all', 'Tümü'],
                    ['active', 'Devam eden'],
                    ['scheduled', 'Planlanan'],
                    ['done', 'Tamamlanan'],
                    ['archive', 'Arşiv'],
                  ] as const
                ).map(([t, label]) => (
                  <Button key={t} variant={tab === t ? 'primary' : 'outline-secondary'} onClick={() => setTab(t)}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <Button
                variant="outline-info"
                size="sm"
                disabled={!canManageOffice || selectedIdList.length === 0}
                onClick={() => setShowSummary(true)}
              >
                Özet
                {selectedIdList.length > 0 && (
                  <span className="ms-1 badge bg-info-subtle text-info border border-info-subtle">{selectedIdList.length}</span>
                )}
              </Button>
              <Button
                variant="outline-success"
                size="sm"
                disabled={!canManageOffice || loading || bulkRequestIds.length === 0}
                onClick={() => setShowBulkDownload(true)}
              >
                Toplu PDF İndir
                {bulkRequestIds.length > 0 && (
                  <span className="ms-1 badge bg-success-subtle text-success border border-success-subtle">
                    {bulkRequestIds.length}
                  </span>
                )}
              </Button>
              <Button variant="primary" size="sm" onClick={() => setEditorId('new')}>
                + Yeni Değerleme Raporu
              </Button>
            </div>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading && <p className="text-muted p-3 mb-0">Yükleniyor...</p>}
          {!loading && sortedFiltered.length > 0 && (
            <div className="table-responsive">
              <Table hover size="sm" className="mb-0 align-middle">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <Form.Check
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Tümünü seç"
                      />
                    </th>
                    <th role="button" style={{ cursor: 'pointer' }} onClick={() => toggleSort('property')}>Taşınmaz{sortIndicator('property')}</th>
                    <th role="button" style={{ cursor: 'pointer' }} onClick={() => toggleSort('customer')}>Müşteri{sortIndicator('customer')}</th>
                    <th role="button" style={{ cursor: 'pointer' }} onClick={() => toggleSort('unit')}>Birim{sortIndicator('unit')}</th>
                    <th>Durum</th>
                    <th role="button" style={{ cursor: 'pointer' }} onClick={() => toggleSort('request')}>Talep{sortIndicator('request')}</th>
                    <th>Planlanan</th>
                    <th>PDF</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sortedFiltered.map((r) => {
                    const busy = actionId === r.id
                    const isArchived = r.status === 'ARCHIVED'
                    return (
                      <tr key={r.id}>
                        <td>
                          <Form.Check
                            type="checkbox"
                            checked={selectedIds.has(r.id)}
                            onChange={() => toggleSelect(r.id)}
                            aria-label={`${propertyTitle(r)} seç`}
                          />
                        </td>
                        <td>
                          <div className="fw-medium">{propertyTitle(r)}</div>
                          <div className="text-muted" style={{ fontSize: 11 }}>
                            {r.propertyNature ?? '—'} {r.reportNo && `· ${r.reportNo}`}
                          </div>
                        </td>
                        <td>{customerDisplayLabel(r.customer)}</td>
                        <td>{r.unitLabel || (r.parentRequest ? `↳ ${r.parentRequest.unitLabel || 'Kopya'}` : '—')}</td>
                        <td style={{ minWidth: 130 }}>
                          {isArchived ? (
                            <Badge bg={statusBadgeBg(r.status)}>{SPK_STATUS_LABELS[r.status] ?? r.status}</Badge>
                          ) : (
                            <Form.Select
                              size="sm"
                              value={normalizeWorkflowStatus(r.status)}
                              disabled={busy}
                              onChange={(e) => updateStatus(r.id, e.target.value as SpkWorkflowStatus)}
                              aria-label="Durum"
                            >
                              {SPK_WORKFLOW_STATUSES.map((s) => (
                                <option key={s.value} value={s.value}>
                                  {s.label}
                                </option>
                              ))}
                            </Form.Select>
                          )}
                        </td>
                        <td>{new Date(r.requestDate).toLocaleDateString('tr-TR')}</td>
                        <td>{r.scheduledDate ? new Date(r.scheduledDate).toLocaleDateString('tr-TR') : '—'}</td>
                        <td>{r.hasDocument ? <span className="text-success">✓</span> : <span className="text-warning">—</span>}</td>
                        <td className="text-end text-nowrap">
                          <Button
                            size="sm"
                            variant={r.status === 'DRAFT' ? 'primary' : 'outline-primary'}
                            className="me-1"
                            disabled={busy}
                            onClick={() => setEditorId(r.id)}
                          >
                            {r.status === 'DRAFT' ? 'Düzenle' : 'Aç'}
                          </Button>
                          <Dropdown align="end" className="d-inline-block">
                            <Dropdown.Toggle size="sm" variant="outline-secondary" disabled={busy}>
                              İşlemler
                            </Dropdown.Toggle>
                            <Dropdown.Menu>
                              {!isArchived && <Dropdown.Item onClick={() => duplicateReport(r.id)}>Kopyala</Dropdown.Item>}
                              {!isArchived && <Dropdown.Item onClick={() => archiveReport(r.id)}>Arşive al</Dropdown.Item>}
                              {isArchived && (
                                <Dropdown.Item onClick={() => restoreReport(r.id)}>Arşivden çıkar</Dropdown.Item>
                              )}
                              <Dropdown.Divider />
                              <Dropdown.Item className="text-danger" onClick={() => deleteReport(r)}>
                                Sil…
                              </Dropdown.Item>
                            </Dropdown.Menu>
                          </Dropdown>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </Table>
            </div>
          )}
          {!loading && sortedFiltered.length === 0 && (
            <p className="text-muted p-4 mb-0 text-center">
              {tab === 'archive'
                ? 'Arşivde rapor yok.'
                : searchQ || selectedCustomerId || tab !== 'all'
                  ? 'Filtreye uygun kayıt yok.'
                  : 'Henüz değerleme raporu yok. Yeni rapor oluşturun.'}
            </p>
          )}
        </Card.Body>
      </Card>

      <CustomerPickerModal
        show={showCustomerPicker}
        onHide={() => setShowCustomerPicker(false)}
        onSelect={onCustomerFilter}
        title="Müşteriye göre filtrele"
      />

      <BulkPdfDownloadModal
        show={showBulkDownload}
        onHide={() => setShowBulkDownload(false)}
        onComplete={fetchList}
        requestIds={bulkRequestIds}
        searchQ={searchQ}
        customerId={selectedCustomerId}
        customerLabel={selectedCustomerLabel}
      />

      <OzelValuationSummaryModal
        show={showSummary}
        onHide={() => setShowSummary(false)}
        selectedIds={selectedIdList}
        customerLabel={selectedCustomerId ? selectedCustomerLabel : undefined}
      />
    </>
  )
}
