'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button, Badge, Modal } from 'react-bootstrap'
import HakedisDetayView from './HakedisDetayView'

type Row = {
  userId: string
  userName: string
  periodId: string
  periodLabel: string
  maasNet: number
  primNet: number
  masrafIade: number
  digerHakedis: number
  toplamHakedis: number
  avansMahsubu: number
  digerKesinti: number
  toplamKesinti: number
  odenecekNet: number
  odenen: number
  kalan: number
  status: string
  iban: string | null
  isActive?: boolean
}

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Taslak',
  PENDING_APPROVAL: 'Onay bekliyor',
  APPROVED: 'Onaylandı',
  PARTIALLY_PAID: 'Kısmi ödendi',
  PAID: 'Ödendi',
  CLOSED: 'Kapalı',
}

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = {
  canManage?: boolean
  periodId: string
  setPeriodId: (id: string) => void
  onOpenDetail: (userId: string, periodId: string) => void
  detailUserId: string | null
  detailPeriodId: string | null
  onCloseDetail: () => void
}

export default function HakedisListView({ canManage = false, periodId, setPeriodId, onOpenDetail, detailUserId, detailPeriodId, onCloseDetail }: Props) {
  const [periods, setPeriods] = useState<{ id: string; year: number; month: number }[]>([])
  const [list, setList] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [paymentPendingOnly, setPaymentPendingOnly] = useState(false)

  useEffect(() => {
    fetch('/api/finans/hakedis/periods').then((r) => r.json()).then((d) => Array.isArray(d) && setPeriods(d))
    if (periods.length > 0 && !periodId) setPeriodId(periods[0].id)
  }, [periods.length, periodId, setPeriodId])

  const refetch = () => {
    if (!periodId) return
    setLoading(true)
    let url = `/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}`
    if (statusFilter) url += `&status=${encodeURIComponent(statusFilter)}`
    if (search) url += `&search=${encodeURIComponent(search)}`
    if (paymentPendingOnly) url += '&paymentPending=1'
    fetch(url)
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    if (!periodId) { setList([]); return }
    refetch()
  }, [periodId, statusFilter, search, paymentPendingOnly])

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex flex-wrap gap-2 align-items-end">
            <Form.Group className="mb-0">
              <Form.Label className="small">Dönem</Form.Label>
              <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} style={{ minWidth: 120 }}>
                <option value="">Seçin</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>{p.year}-{String(p.month).padStart(2, '0')}</option>
                ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Durum</Form.Label>
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minWidth: 140 }}>
                <option value="">Tümü</option>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-0">
              <Form.Label className="small">Personel ara</Form.Label>
              <Form.Control type="text" placeholder="Ad veya e-posta..." value={search} onChange={(e) => setSearch(e.target.value)} style={{ minWidth: 160 }} />
            </Form.Group>
            <Form.Group className="mb-0 d-flex align-items-center">
              <Form.Check type="checkbox" id="filter-payment-pending" checked={paymentPendingOnly} onChange={(e) => setPaymentPendingOnly(e.target.checked)} />
              <Form.Label className="small mb-0 ms-1" htmlFor="filter-payment-pending">Ödeme bekleyen (kalan &gt; 0)</Form.Label>
            </Form.Group>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Body className="p-0">
          {!periodId ? (
            <p className="text-muted p-3 mb-0">Dönem seçin.</p>
          ) : loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <div className="table-responsive">
              <Table size="sm" className="mb-0">
                <thead>
                  <tr>
                    <th>Personel</th>
                    <th>Dönem</th>
                    <th className="text-end">Maaş Net</th>
                    <th className="text-end">Prim</th>
                    <th className="text-end">Masraf</th>
                    <th className="text-end">Top. Hakediş</th>
                    <th className="text-end">Kesinti</th>
                    <th className="text-end">Ödenecek Net</th>
                    <th className="text-end">Ödenen</th>
                    <th className="text-end">Kalan</th>
                    <th>Durum</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={`${r.userId}-${r.periodId}`}>
                      <td>{r.userName} {r.isActive === false && <span className="badge bg-secondary ms-1">Pasif</span>}</td>
                      <td>{r.periodLabel}</td>
                      <td className="text-end">{formatMoney(r.maasNet)}</td>
                      <td className="text-end">{formatMoney(r.primNet)}</td>
                      <td className="text-end">{formatMoney(r.masrafIade)}</td>
                      <td className="text-end">{formatMoney(r.toplamHakedis)}</td>
                      <td className="text-end">{formatMoney(r.toplamKesinti)}</td>
                      <td className="text-end fw-bold">{formatMoney(r.odenecekNet)}</td>
                      <td className="text-end">{formatMoney(r.odenen)}</td>
                      <td className="text-end">{formatMoney(r.kalan)}</td>
                      <td><Badge bg={r.status === 'PAID' ? 'success' : r.status === 'APPROVED' ? 'primary' : 'secondary'}>{STATUS_LABEL[r.status] || r.status}</Badge></td>
                      <td>
                        <Button size="sm" variant="outline-secondary" onClick={() => onOpenDetail(r.userId, r.periodId)}>Detay</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      <Modal show={!!detailUserId && !!detailPeriodId} onHide={onCloseDetail} size="xl">
        <Modal.Header closeButton><Modal.Title>Hakediş detayı</Modal.Title></Modal.Header>
        <Modal.Body>
          {detailUserId && detailPeriodId && (
            <HakedisDetayView canManage={canManage} userId={detailUserId} periodId={detailPeriodId} onClose={onCloseDetail} onRefresh={() => { onCloseDetail(); refetch() }} />
          )}
        </Modal.Body>
      </Modal>
    </>
  )
}
