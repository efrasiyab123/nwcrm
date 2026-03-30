'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import SozlesmeDetayView from './SozlesmeDetayView'

const CONTRACT_TYPES: Record<string, string> = {
  KIRA: 'Kira',
  HIZMET: 'Hizmet',
  SATIS: 'Satış / Ön Protokol',
  KOMISYON: 'Komisyon / Prim',
  TASERON: 'Taşeron / Tedarik',
  ISCILIK: 'İşçilik / Freelance',
  DIGER: 'Diğer',
}

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  SENT_FOR_SIGNATURE: 'İmza Bekliyor',
  SIGNED: 'İmzalı',
  ACTIVE: 'Aktif',
  SUSPENDED: 'Askıda',
  TERMINATED: 'Feshedildi',
  EXPIRED: 'Süresi Doldu',
}

function formatMoney(n: number, cur = 'TRY') {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: cur }).format(n)
}

type Row = {
  id: string
  contractNo: string
  name: string
  contractType: string
  cashCari: { id: string; name: string }
  startDate: string
  endDate: string | null
  status: string
  totalAmount: number | null
  currency: string
}

type Props = { onOpenDetail: (id: string) => void; detailId: string | null; onCloseDetail: () => void; onSaved: () => void; cariRefreshKey?: number }

export default function SozlesmeListView({ onOpenDetail, detailId, onCloseDetail, onSaved, cariRefreshKey = 0 }: Props) {
  const [list, setList] = useState<Row[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [cariFilter, setCariFilter] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetch('/api/finans/caris').then((r) => r.json()).then((d) => Array.isArray(d) && setCaris(d))
  }, [cariRefreshKey])

  useEffect(() => {
    setLoading(true)
    let url = '/api/finans/contracts?'
    if (statusFilter) url += `status=${encodeURIComponent(statusFilter)}&`
    if (typeFilter) url += `contractType=${encodeURIComponent(typeFilter)}&`
    if (cariFilter) url += `cashCariId=${encodeURIComponent(cariFilter)}&`
    if (search) url += `search=${encodeURIComponent(search)}&`
    fetch(url)
      .then((r) => r.json())
      .then((d) => setList(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false))
  }, [statusFilter, typeFilter, cariFilter, search])

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex flex-wrap gap-2 align-items-end">
            <Form.Group className="mb-0">
              <Form.Label className="small">Durum</Form.Label>
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minWidth: 140 }}>
                <option value="">Tümü</option>
                {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Tip</Form.Label>
              <Form.Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ minWidth: 160 }}>
                <option value="">Tümü</option>
                {Object.entries(CONTRACT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Cari</Form.Label>
              <Form.Select value={cariFilter} onChange={(e) => setCariFilter(e.target.value)} style={{ minWidth: 180 }}>
                <option value="">Tümü</option>
                {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">No / Ad</Form.Label>
              <Form.Control type="text" placeholder="Ara..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ minWidth: 160 }} />
            </Form.Group>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Ad / Konu</th>
                    <th>Tip</th>
                    <th>Cari</th>
                    <th>Başlangıç</th>
                    <th>Bitiş</th>
                    <th className="text-end">Bedel</th>
                    <th>Durum</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id}>
                      <td>{r.contractNo}</td>
                      <td>{r.name}</td>
                      <td>{CONTRACT_TYPES[r.contractType] || r.contractType}</td>
                      <td>{r.cashCari?.name}</td>
                      <td>{new Date(r.startDate).toLocaleDateString('tr-TR')}</td>
                      <td>{r.endDate ? new Date(r.endDate).toLocaleDateString('tr-TR') : '—'}</td>
                      <td className="text-end">{r.totalAmount != null ? formatMoney(r.totalAmount, r.currency) : '—'}</td>
                      <td><Badge bg={r.status === 'ACTIVE' ? 'success' : r.status === 'DRAFT' ? 'secondary' : 'primary'}>{STATUS_LABELS[r.status] || r.status}</Badge></td>
                      <td><Button size="sm" variant="outline-secondary" onClick={() => onOpenDetail(r.id)}>Detay</Button></td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      <Modal show={!!detailId} onHide={onCloseDetail} size="xl">
        <Modal.Header closeButton><Modal.Title>Sözleşme detayı</Modal.Title></Modal.Header>
        <Modal.Body>
          {detailId && (
              <SozlesmeDetayView
                contractId={detailId}
                onClose={onCloseDetail}
                onRefresh={() => {
                  onSaved()
                  let url = '/api/finans/contracts?'
                  if (statusFilter) url += `status=${encodeURIComponent(statusFilter)}&`
                  if (typeFilter) url += `contractType=${encodeURIComponent(typeFilter)}&`
                  if (cariFilter) url += `cashCariId=${encodeURIComponent(cariFilter)}&`
                  if (search) url += `search=${encodeURIComponent(search)}&`
                  fetch(url).then((r) => r.json()).then((d) => setList(Array.isArray(d) ? d : []))
                }}
              />
            )}
        </Modal.Body>
      </Modal>
    </>
  )
}
