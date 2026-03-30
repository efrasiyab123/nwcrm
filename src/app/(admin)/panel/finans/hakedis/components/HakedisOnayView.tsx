'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Row = { userId: string; userName: string; periodId: string; periodLabel: string; odenecekNet: number; kalan: number; status: string }

function formatMoney(n: number) {
  return new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)
}

type Props = { periodId: string; setPeriodId: (id: string) => void }

export default function HakedisOnayView({ periodId, setPeriodId }: Props) {
  const [periods, setPeriods] = useState<{ id: string; year: number; month: number }[]>([])
  const [list, setList] = useState<Row[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState('PENDING_APPROVAL')

  useEffect(() => {
    fetch('/api/finans/hakedis/periods').then((r) => r.json()).then((d) => Array.isArray(d) && setPeriods(d))
  }, [])

  useEffect(() => {
    if (!periodId) { setList([]); return }
    setLoading(true)
    const url = statusFilter
      ? `/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}&status=${encodeURIComponent(statusFilter)}`
      : `/api/finans/hakedis/list?periodId=${encodeURIComponent(periodId)}`
    fetch(url)
      .then((r) => r.json())
      .then((data) => setList(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false))
  }, [periodId, statusFilter])

  const handleAction = (userId: string, action: 'submit' | 'approve' | 'reject') => {
    fetch('/api/finans/hakedis/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, periodId, action }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success(action === 'approve' ? 'Onaylandı' : action === 'reject' ? 'Geri alındı' : 'Gönderildi')
        setLoading(true)
        fetch(statusFilter ? `/api/finans/hakedis/list?periodId=${periodId}&status=${statusFilter}` : `/api/finans/hakedis/list?periodId=${periodId}`)
          .then((r) => r.json())
          .then((d) => setList(Array.isArray(d) ? d : []))
          .finally(() => setLoading(false))
      })
      .catch((e) => toast.error(e.message))
  }

  return (
    <>
      <Card className="mb-3">
        <Card.Body>
          <div className="d-flex gap-2 align-items-end">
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
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ minWidth: 160 }}>
                <option value="PENDING_APPROVAL">Onay bekleyen</option>
                <option value="DRAFT">Taslak</option>
                <option value="APPROVED">Onaylı</option>
                <option value="">Tümü</option>
              </Form.Select>
            </Form.Group>
          </div>
        </Card.Body>
      </Card>

      <Card>
        <Card.Header><strong>Onay merkezi</strong></Card.Header>
        <Card.Body className="p-0">
          {!periodId ? (
            <p className="text-muted p-3 mb-0">Dönem seçin.</p>
          ) : loading ? (
            <p className="text-muted p-3 mb-0">Yükleniyor...</p>
          ) : (
            <Table size="sm" className="mb-0">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Dönem</th>
                  <th className="text-end">Ödenecek net</th>
                  <th className="text-end">Kalan</th>
                  <th>Durum</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={`${r.userId}-${r.periodId}`}>
                    <td>{r.userName}</td>
                    <td>{r.periodLabel}</td>
                    <td className="text-end">{formatMoney(r.odenecekNet)}</td>
                    <td className="text-end">{formatMoney(r.kalan)}</td>
                    <td>{r.status}</td>
                    <td>
                      {r.status === 'PENDING_APPROVAL' && (
                        <>
                          <Button size="sm" variant="success" className="me-1" onClick={() => handleAction(r.userId, 'approve')}>Onayla</Button>
                          <Button size="sm" variant="outline-danger" onClick={() => handleAction(r.userId, 'reject')}>Reddet</Button>
                        </>
                      )}
                      {r.status === 'DRAFT' && (
                        <Button size="sm" variant="outline-primary" onClick={() => handleAction(r.userId, 'submit')}>Onaya gönder</Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </>
  )
}
