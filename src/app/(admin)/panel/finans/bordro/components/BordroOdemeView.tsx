'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Table, Badge, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Period = { id: string; year: number; month: number; status: string }
type PayrollRow = {
  id: string
  payableNet: number
  paidAmount: number
  status: string
  period: Period
  user: { id: string; firstName: string | null; lastName: string | null; email: string }
}

const ODEME_YONTEMI = [
  { value: 'HAVALE_EFT', label: 'Havale/EFT' },
  { value: 'FAST', label: 'FAST' },
  { value: 'NAKIT', label: 'Nakit' },
]

export default function BordroOdemeView() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState('')
  const [payrolls, setPayrolls] = useState<PayrollRow[]>([])
  const [accounts, setAccounts] = useState<{ id: string; name: string; type: string }[]>([])
  const [defaultAccountId, setDefaultAccountId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('HAVALE_EFT')
  const [rowAccounts, setRowAccounts] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/finans/closing/periods').then((r) => r.json()),
      fetch('/api/finans/accounts?activeOnly=true').then((r) => r.json()),
    ])
      .then(([periodData, accountData]) => {
        setPeriods(Array.isArray(periodData) ? periodData : [])
        setAccounts(Array.isArray(accountData) ? accountData : [])
        if (Array.isArray(periodData) && periodData.length && !periodId) setPeriodId(periodData[0].id)
      })
      .catch(() => {})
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

  const unpaid = payrolls.filter((p) => Number(p.payableNet) - Number(p.paidAmount) > 0 && p.status !== 'PAID')

  const getAccountForRow = (payrollId: string) => rowAccounts[payrollId] || defaultAccountId

  const handlePayOne = (p: PayrollRow) => {
    const accountId = getAccountForRow(p.id)
    if (!accountId) {
      toast.warning('Önce ödeme hesabı seçin (üstte veya satırda).')
      return
    }
    toast.info('Ödeme API bağlandığında işlem yapılacak.')
  }

  const handlePayAll = () => {
    if (unpaid.length === 0) {
      toast.warning('Ödenecek bordro yok.')
      return
    }
    if (!defaultAccountId) {
      toast.warning('Varsayılan ödeme hesabı seçin.')
      return
    }
    toast.info('Toplu ödeme API bağlandığında işlem yapılacak.')
  }

  return (
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Bordro Ödeme Emirleri</h5>
        <p className="text-muted small mb-3">
          Dönem seçin; ödenecek personel listesinde her satır için Banka/Kasa seçebilirsiniz. Ödeme yapılınca bordro
          PAID olur ve Kasa modülünde MAAS_ODEME fişi oluşur. Aynı bordro ikinci kez ödenemez.
        </p>
        <div className="row g-2 mb-3">
          <div className="col-md-3">
            <Form.Label className="small">Dönem</Form.Label>
            <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} disabled={loading}>
              <option value="">Seçin</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.year}-{String(p.month).padStart(2, '0')}
                </option>
              ))}
            </Form.Select>
          </div>
          <div className="col-md-3">
            <Form.Label className="small">Varsayılan hesap (Banka/Kasa)</Form.Label>
            <Form.Select value={defaultAccountId} onChange={(e) => setDefaultAccountId(e.target.value)}>
              <option value="">Seçin</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.type})
                </option>
              ))}
            </Form.Select>
          </div>
          <div className="col-md-3">
            <Form.Label className="small">Ödeme yöntemi</Form.Label>
            <Form.Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {ODEME_YONTEMI.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Form.Select>
          </div>
          <div className="col-md-3 d-flex align-items-end">
            <Button variant="primary" onClick={handlePayAll} disabled={unpaid.length === 0 || !defaultAccountId}>
              Toplu Öde
            </Button>
          </div>
        </div>
        {loading ? (
          <p className="text-muted">Yükleniyor...</p>
        ) : (
          <Table responsive hover className="mb-0">
            <thead>
              <tr>
                <th>Personel</th>
                <th>Net ödenecek</th>
                <th>Ödenen</th>
                <th>Kalan</th>
                <th>Ödeme hesabı</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {payrolls.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-muted">
                    Bu dönemde bordro yok.
                  </td>
                </tr>
              ) : (
                payrolls.map((p) => {
                  const remaining = Number(p.payableNet) - Number(p.paidAmount)
                  const canPay = remaining > 0
                  return (
                    <tr key={p.id}>
                      <td>{[p.user.firstName, p.user.lastName].filter(Boolean).join(' ') || p.user.email}</td>
                      <td>{formatMoney(p.payableNet)}</td>
                      <td>{formatMoney(p.paidAmount)}</td>
                      <td>{formatMoney(remaining)}</td>
                      <td>
                        <Form.Select
                          size="sm"
                          style={{ minWidth: 140 }}
                          value={getAccountForRow(p.id)}
                          onChange={(e) => setRowAccounts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        >
                          <option value="">Varsayılan</option>
                          {accounts.map((a) => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                          ))}
                        </Form.Select>
                      </td>
                      <td>
                        <Badge bg={p.status === 'PAID' ? 'success' : canPay ? 'warning' : 'secondary'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td>
                        {canPay && (
                          <Button size="sm" variant="primary" onClick={() => handlePayOne(p)}>
                            Öde
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </Table>
        )}
      </Card.Body>
    </Card>
  )
}
