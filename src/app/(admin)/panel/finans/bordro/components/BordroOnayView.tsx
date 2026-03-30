'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Badge, Button, Modal } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Period = { id: string; year: number; month: number; status: string }
type PayrollRow = {
  id: string
  payableNet: number
  status: string
  period: Period
  user: { id: string; firstName: string | null; lastName: string | null; email: string }
}

export default function BordroOnayView() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState('')
  const [payrolls, setPayrolls] = useState<PayrollRow[]>([])
  const [loading, setLoading] = useState(true)
  const [modalShow, setModalShow] = useState<'approve' | 'reject' | null>(null)
  const [selectedPayroll, setSelectedPayroll] = useState<PayrollRow | null>(null)
  const [reason, setReason] = useState('')

  useEffect(() => {
    fetch('/api/finans/closing/periods')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : []
        setPeriods(list)
        if (list.length && !periodId) setPeriodId(list[0].id)
      })
      .catch(() => setPeriods([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!periodId) {
      setPayrolls([])
      return
    }
    setLoading(true)
    fetch(`/api/finans/closing/payroll?periodId=${periodId}`)
      .then((r) => r.json())
      .then((data) => setPayrolls(Array.isArray(data) ? data : []))
      .catch(() => setPayrolls([]))
      .finally(() => setLoading(false))
  }, [periodId])

  const formatMoney = (n: number) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(n)

  const pending = payrolls.filter(
    (p) =>
      p.status === 'PENDING_MANAGER_APPROVAL' ||
      p.status === 'PENDING_FINANCE_APPROVAL' ||
      p.status === 'DRAFT'
  )

  const openModal = (action: 'approve' | 'reject', row: PayrollRow) => {
    setSelectedPayroll(row)
    setModalShow(action)
    setReason('')
  }

  const submitApproval = () => {
    const trimmed = reason.trim()
    if (!trimmed) {
      toast.warning('Sebep zorunludur.')
      return
    }
    if (!selectedPayroll) return
    toast.info('Onay API bağlandığında işlem yapılacak.')
    setModalShow(null)
    setSelectedPayroll(null)
    setReason('')
  }

  return (
    <>
      <Card>
        <Card.Body>
          <h5 className="card-title mb-3">Bordro Onay Merkezi</h5>
          <p className="text-muted small mb-3">
            Yönetici: dönem/kişiyi onaylar. Finans/Muhasebe: son onayı verir ve ödemeyi başlatır. Onayla/Reddet için
            sebep zorunludur.
          </p>
          <Form.Group className="mb-3">
            <Form.Label>Dönem</Form.Label>
            <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} disabled={loading}>
              <option value="">Seçin</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.year}-{String(p.month).padStart(2, '0')} ({p.status})
                </option>
              ))}
            </Form.Select>
          </Form.Group>
          {loading ? (
            <p className="text-muted">Yükleniyor...</p>
          ) : (
            <Table responsive hover className="mb-0">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>Net ödenecek</th>
                  <th>Banka bilgisi</th>
                  <th>Uyarılar</th>
                  <th>Durum</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {payrolls.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      Bu dönemde bordro yok.
                    </td>
                  </tr>
                ) : (
                  payrolls.map((p) => (
                    <tr key={p.id}>
                      <td>{[p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.email}</td>
                      <td>{formatMoney(p.payableNet)}</td>
                      <td className="small text-muted">—</td>
                      <td className="small text-muted">—</td>
                      <td>
                        <Badge bg={pending.some((x) => x.id === p.id) ? 'warning' : 'secondary'}>{p.status}</Badge>
                      </td>
                      <td>
                        {pending.some((x) => x.id === p.id) && (
                          <>
                            <Button size="sm" variant="outline-success" className="me-1" onClick={() => openModal('approve', p)}>
                              Onayla
                            </Button>
                            <Button size="sm" variant="outline-danger" onClick={() => openModal('reject', p)}>
                              Reddet
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>

      <Modal show={modalShow !== null} onHide={() => { setModalShow(null); setSelectedPayroll(null); setReason('') }}>
        <Modal.Header closeButton>
          <Modal.Title>{modalShow === 'approve' ? 'Onayla' : 'Reddet'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedPayroll && (
            <p className="mb-2">
              <strong>{[selectedPayroll.user.firstName, selectedPayroll.user.lastName].filter(Boolean).join(' ') || selectedPayroll.user.email}</strong> — {formatMoney(selectedPayroll.payableNet)}
            </p>
          )}
          <Form.Group>
            <Form.Label>Sebep (zorunlu)</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={modalShow === 'reject' ? 'Red sebebini yazın...' : 'Onay notu (opsiyonel ama alan zorunlu)...'}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => { setModalShow(null); setSelectedPayroll(null); setReason('') }}>
            İptal
          </Button>
          <Button variant={modalShow === 'approve' ? 'success' : 'danger'} onClick={submitApproval}>
            {modalShow === 'approve' ? 'Onayla' : 'Reddet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
