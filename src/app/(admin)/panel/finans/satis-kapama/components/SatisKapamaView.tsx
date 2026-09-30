'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Form,
  Modal,
  Row,
  Table,
  Tab,
  Tabs,
} from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { toast } from 'react-toastify'

const formatMoney = (n: number) =>
  new Intl.NumberFormat('tr-TR', { style: 'decimal', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)

type Period = { id: string; year: number; month: number; status: string }
type Summary = {
  periodId: string
  totalBrut: number
  totalKesinti: number
  odenecekNet: number
  odenen: number
  kalan: number
}
type User = { id: string; firstName: string | null; lastName: string | null; email: string; role: string }
type PayrollRow = {
  id: string
  periodId: string
  userId: string
  totalBrut: number
  totalDeductions: number
  payableNet: number
  paidAmount: number
  status: string
  user: User
  period: { id: string; year: number; month: number; status: string }
  deductions: { id: string; type: string; amount: number; description: string | null }[]
  commissionItems: {
    id: string
    ruleName: string | null
    matrahAmount: number
    amount: number
    rateOrFixed: number | null
    closingRecord?: { id: string; closingDate: string; saleAmount: number; commissionAmount: number }
  }[]
}
type CommissionRule = {
  id: string
  name: string
  calculationType: string
  matrah: string
  value: number | null
  trigger: string
  isActive: boolean
  whoApplies?: string
  whoAppliesConfig?: { roleIds?: string[]; userIds?: string[] }
}
type Account = { id: string; name: string; type: string }
type ClosingRecord = {
  id: string
  sourceType: string
  closingDate: string
  saleAmount: number
  commissionAmount: number
  period?: { year: number; month: number }
  persons: { user: { firstName: string | null; lastName: string | null } }[]
}

const STATUS_LABELS: Record<string, { label: string; variant: string }> = {
  OPEN: { label: 'Açık', variant: 'secondary' },
  PENDING_APPROVAL: { label: 'Onayda', variant: 'warning' },
  CLOSED: { label: 'Kapanmış', variant: 'success' },
  REOPENED: { label: 'Yeniden Açıldı', variant: 'info' },
  DRAFT: { label: 'Taslak', variant: 'secondary' },
  PENDING_MANAGER_APPROVAL: { label: 'Yönetici Onayı', variant: 'warning' },
  APPROVED_BY_MANAGER: { label: 'Yönetici Onaylı', variant: 'info' },
  PENDING_FINANCE: { label: 'Finans Onayı', variant: 'warning' },
  APPROVED_BY_FINANCE: { label: 'Finans Onaylı', variant: 'info' },
  PAID: { label: 'Ödendi', variant: 'success' },
}

export default function SatisKapamaView() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [periodId, setPeriodId] = useState<string>('')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [payroll, setPayroll] = useState<PayrollRow[]>([])
  const [rules, setRules] = useState<CommissionRule[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [calculating, setCalculating] = useState(false)
  const [showPayModal, setShowPayModal] = useState(false)
  const [payTarget, setPayTarget] = useState<PayrollRow | null>(null)
  const [payAccountId, setPayAccountId] = useState('')
  const [payMethod, setPayMethod] = useState('HAVALE_EFT')
  const [payAmount, setPayAmount] = useState('')
  const [showRuleModal, setShowRuleModal] = useState(false)
  const [showClosingModal, setShowClosingModal] = useState(false)
  const [closingRecords, setClosingRecords] = useState<ClosingRecord[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [activeTab, setActiveTab] = useState('payroll')
  const [filterUserId, setFilterUserId] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [detailRow, setDetailRow] = useState<PayrollRow | null>(null)

  const loadPeriods = useCallback(async () => {
    const res = await fetch('/api/finans/closing/periods')
    if (!res.ok) return []
    const data = await res.json()
    const list = Array.isArray(data) ? data : []
    setPeriods(list)
    return list
  }, [])

  useEffect(() => {
    let mounted = true
    const run = async () => {
      const y = new Date().getFullYear()
      const m = new Date().getMonth() + 1
      const createRes = await fetch('/api/finans/closing/periods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year: y, month: m }),
      })
      const created = await createRes.json().catch(() => null)
      if (mounted && created?.id) setPeriodId(created.id)
      const list = await loadPeriods()
      if (mounted && list.length > 0 && !created?.id) {
        const found = list.find((p: Period) => p.year === y && p.month === m)
        if (found) setPeriodId(found.id)
        else setPeriodId(list[0].id)
      }
    }
    run()
    return () => { mounted = false }
  }, [loadPeriods])

  useEffect(() => {
    if (!periodId) {
      setSummary(null)
      setPayroll([])
      setLoading(false)
      return
    }
    setLoading(true)
    Promise.all([
      fetch(`/api/finans/closing/summary?periodId=${periodId}`).then((r) => r.json()),
      fetch(`/api/finans/closing/payroll?periodId=${periodId}`).then((r) => r.json()),
    ])
      .then(([sum, pay]) => {
        setSummary(sum.error ? null : sum)
        setPayroll(Array.isArray(pay) ? pay : [])
      })
      .catch(() => {
        setSummary(null)
        setPayroll([])
      })
      .finally(() => setLoading(false))
  }, [periodId])

  useEffect(() => {
    fetch('/api/finans/closing/commission-rules')
      .then((r) => r.json())
      .then((d) => setRules(Array.isArray(d) ? d : []))
      .catch(() => setRules([]))
  }, [])

  useEffect(() => {
    fetch('/api/finans/accounts?activeOnly=true')
      .then((r) => r.json())
      .then((d) => setAccounts(Array.isArray(d) ? d : []))
      .catch(() => setAccounts([]))
  }, [])

  useEffect(() => {
    fetch('/api/finans/closing/users').then((r) => r.json()).then((d) => setUsers(Array.isArray(d) ? d : [])).catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    if (!periodId) { setClosingRecords([]); return }
    const period = periods.find((p) => p.id === periodId)
    if (!period) { setClosingRecords([]); return }
    const start = new Date(period.year, period.month - 1, 1).toISOString().slice(0, 10)
    const end = new Date(period.year, period.month, 0).toISOString().slice(0, 10)
    fetch(`/api/finans/closing/records?periodId=${periodId}&from=${start}&to=${end}`)
      .then((r) => r.json())
      .then((d) => setClosingRecords(Array.isArray(d) ? d : []))
      .catch(() => setClosingRecords([]))
  }, [periodId, periods])

  const handleCalculate = async () => {
    if (!periodId) return
    setCalculating(true)
    try {
      const res = await fetch('/api/finans/closing/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ periodId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Hesaplama başarısız')
      toast.success(`Hesaplandı: ${data.createdItems ?? 0} prim kalemi, ${data.payrollCount ?? 0} bordro`)
      const [sum, pay] = await Promise.all([
        fetch(`/api/finans/closing/summary?periodId=${periodId}`).then((r) => r.json()),
        fetch(`/api/finans/closing/payroll?periodId=${periodId}`).then((r) => r.json()),
      ])
      setSummary(sum.error ? null : sum)
      setPayroll(Array.isArray(pay) ? pay : [])
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Prim hesaplanamadı')
    } finally {
      setCalculating(false)
    }
  }

  const handlePay = () => {
    if (!payTarget || !payAccountId || !payAmount) return
    const amt = parseFloat(payAmount)
    if (amt <= 0) return
    const maxPay = payTarget.payableNet - payTarget.paidAmount
    if (amt > maxPay) {
      toast.warning(`Maksimum ödenecek: ${formatMoney(maxPay)}`)
      return
    }
    fetch('/api/finans/closing/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        payrollSummaryId: payTarget.id,
        accountId: payAccountId,
        paymentMethod: payMethod,
        amount: amt,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Ödeme fişi oluşturuldu')
        setShowPayModal(false)
        setPayTarget(null)
        setPayAmount('')
        fetch(`/api/finans/closing/summary?periodId=${periodId}`).then((r) => r.json()).then((s) => !s.error && setSummary(s))
        fetch(`/api/finans/closing/payroll?periodId=${periodId}`).then((r) => r.json()).then((p) => Array.isArray(p) && setPayroll(p))
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : 'Ödeme alınamadı'))
  }

  const openPayModal = (row: PayrollRow) => {
    setPayTarget(row)
    setPayAccountId(accounts[0]?.id ?? '')
    setPayAmount(String(Math.max(0, row.payableNet - row.paidAmount)))
    setShowPayModal(true)
  }

  const currentPeriod = periods.find((p) => p.id === periodId)
  const periodStatus = currentPeriod?.status ?? 'OPEN'

  const filteredPayroll = payroll.filter((row) => {
    if (filterUserId && row.userId !== filterUserId) return false
    if (filterStatus && row.status !== filterStatus) return false
    return true
  })

  const avansFor = (row: PayrollRow) =>
    row.deductions.filter((d) => d.type === 'AVANS').reduce((s, d) => s + d.amount, 0)
  const digerKesintiFor = (row: PayrollRow) =>
    row.deductions.filter((d) => d.type !== 'AVANS').reduce((s, d) => s + d.amount, 0)

  return (
    <>
      <Card className="mb-3">
        <CardBody>
          <Row className="g-2 align-items-end mb-3">
            <Col md={3}>
              <Form.Label className="small">Seçili Dönem</Form.Label>
              <Form.Select
                value={periodId}
                onChange={(e) => setPeriodId(e.target.value)}
              >
                <option value="">Dönem seçin</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.year}/{String(p.month).padStart(2, '0')}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Label className="small">Dönem durumu</Form.Label>
              <Form.Select
                size="sm"
                value={periodStatus}
                onChange={async (e) => {
                  const newStatus = e.target.value
                  if (!periodId) return
                  try {
                    const res = await fetch(`/api/finans/closing/periods/${periodId}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ status: newStatus }),
                    })
                    if (!res.ok) throw new Error((await res.json()).error)
                    toast.success('Dönem durumu güncellendi')
                    loadPeriods()
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Güncellenemedi')
                  }
                }}
              >
                <option value="OPEN">Açık</option>
                <option value="PENDING_APPROVAL">Onayda</option>
                <option value="CLOSED">Kapanmış</option>
                <option value="REOPENED">Yeniden Açıldı</option>
              </Form.Select>
            </Col>
            <Col>
              <Button
                variant="primary"
                disabled={!periodId || calculating}
                onClick={handleCalculate}
              >
                <IconifyIcon icon="mdi:calculator" className="me-1" />
                {calculating ? 'Hesaplanıyor…' : 'Tamamlanan İşleri Getir ve Prim Hesapla'}
              </Button>
            </Col>
          </Row>

          {periodId && (
            <Row className="g-2">
              <Col xs={6} md={2}>
                <div className="border rounded p-2 bg-light">
                  <small className="text-muted d-block">Toplam Brüt Hakediş (₺)</small>
                  <strong>{formatMoney(summary?.totalBrut ?? 0)}</strong>
                </div>
              </Col>
              <Col xs={6} md={2}>
                <div className="border rounded p-2 bg-light">
                  <small className="text-muted d-block">Toplam Kesinti (₺)</small>
                  <strong>{formatMoney(summary?.totalKesinti ?? 0)}</strong>
                </div>
              </Col>
              <Col xs={6} md={2}>
                <div className="border rounded p-2 bg-light">
                  <small className="text-muted d-block">Ödenecek Net (₺)</small>
                  <strong className="text-primary">{formatMoney(summary?.odenecekNet ?? 0)}</strong>
                </div>
              </Col>
              <Col xs={6} md={2}>
                <div className="border rounded p-2 bg-light">
                  <small className="text-muted d-block">Ödenen (₺)</small>
                  <strong className="text-success">{formatMoney(summary?.odenen ?? 0)}</strong>
                </div>
              </Col>
              <Col xs={6} md={2}>
                <div className="border rounded p-2 bg-light">
                  <small className="text-muted d-block">Kalan Borç (₺)</small>
                  <strong className="text-danger">{formatMoney(summary?.kalan ?? 0)}</strong>
                </div>
              </Col>
            </Row>
          )}
        </CardBody>
      </Card>

      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k ?? 'payroll')}>
        <Tab eventKey="payroll" title="Bordro & Prim Listesi">
          <Card>
            <CardBody>
              {payroll.length > 0 && (
                <Row className="g-2 mb-3">
                  <Col md={2}>
                    <Form.Label className="small mb-0">Personel</Form.Label>
                    <Form.Select size="sm" value={filterUserId} onChange={(e) => setFilterUserId(e.target.value)}>
                      <option value="">Tümü</option>
                      {payroll.map((row) => (
                        <option key={row.userId} value={row.userId}>
                          {[row.user.firstName, row.user.lastName].filter(Boolean).join(' ') || row.user.email}
                        </option>
                      ))}
                    </Form.Select>
                  </Col>
                  <Col md={2}>
                    <Form.Label className="small mb-0">Durum</Form.Label>
                    <Form.Select size="sm" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                      <option value="">Tümü</option>
                      {Object.entries(STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </Form.Select>
                  </Col>
                </Row>
              )}
              {loading ? (
                <p className="text-muted">Yükleniyor…</p>
              ) : payroll.length === 0 ? (
                <p className="text-muted mb-0">
                  Bu dönemde bordro kaydı yok. Kapanış kayıtları ekleyip &quot;Tamamlanan İşleri Getir ve Prim Hesapla&quot; ile taslak oluşturabilirsiniz.
                </p>
              ) : (
                <Table responsive size="sm">
                  <thead>
                    <tr>
                      <th>Personel</th>
                      <th>Rol</th>
                      <th>Dönem</th>
                      <th>Toplam Brüt Hakediş</th>
                      <th>Avans Mahsubu</th>
                      <th>Diğer Kesintiler</th>
                      <th>Ödenecek Net</th>
                      <th>Ödenen</th>
                      <th>Kalan</th>
                      <th>Durum</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayroll.map((row) => {
                      const kalan = row.payableNet - row.paidAmount
                      const canPay = kalan > 0 && periodStatus !== 'CLOSED'
                      const avans = avansFor(row)
                      const diger = digerKesintiFor(row)
                      return (
                        <tr key={row.id}>
                          <td>
                            {[row.user.firstName, row.user.lastName].filter(Boolean).join(' ') || row.user.email}
                          </td>
                          <td>{row.user.role || '—'}</td>
                          <td>{row.period ? `${row.period.year}/${String(row.period.month).padStart(2, '0')}` : '—'}</td>
                          <td>{formatMoney(row.totalBrut)}</td>
                          <td>{formatMoney(avans)}</td>
                          <td>{formatMoney(diger)}</td>
                          <td>{formatMoney(row.payableNet)}</td>
                          <td>{formatMoney(row.paidAmount)}</td>
                          <td>{formatMoney(kalan)}</td>
                          <td>
                            <Badge bg={STATUS_LABELS[row.status]?.variant ?? 'secondary'}>
                              {STATUS_LABELS[row.status]?.label ?? row.status}
                            </Badge>
                          </td>
                          <td>
                            <div className="d-flex gap-1">
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                onClick={() => setDetailRow(row)}
                                title="Prim kalemleri"
                              >
                                Detay
                              </Button>
                              <Button
                                size="sm"
                                variant="outline-primary"
                                disabled={!canPay}
                                onClick={() => { window.location.href = '/panel/finans/hakedis' }}
                              >
                                Ödeme Merkezi
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Tab>
        <Tab eventKey="closing" title="Kapanış Kayıtları">
          <Card>
            <CardBody>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="mb-0">Dönem kapanış kayıtları (satış/sözleşme/tahsilat)</h6>
                <Button size="sm" variant="primary" disabled={!periodId} onClick={() => setShowClosingModal(true)}>
                  Kapanış Ekle
                </Button>
              </div>
              {closingRecords.length === 0 ? (
                <p className="text-muted mb-0">Bu dönemde kapanış kaydı yok. Ekleme yapıp &quot;Tamamlanan İşleri Getir ve Prim Hesapla&quot; ile prim üretebilirsiniz.</p>
              ) : (
                <Table size="sm">
                  <thead>
                    <tr>
                      <th>Tarih</th>
                      <th>Kaynak</th>
                      <th>Satış (₺)</th>
                      <th>Komisyon (₺)</th>
                      <th>Personel</th>
                    </tr>
                  </thead>
                  <tbody>
                    {closingRecords.map((r) => (
                      <tr key={r.id}>
                        <td>{new Date(r.closingDate).toLocaleDateString('tr-TR')}</td>
                        <td>{r.sourceType === 'SALE_DONE' ? 'Satış' : r.sourceType === 'CONTRACT_SIGNED' ? 'Sözleşme' : r.sourceType === 'COLLECTION' ? 'Tahsilat' : r.sourceType}</td>
                        <td>{formatMoney(r.saleAmount)}</td>
                        <td>{formatMoney(r.commissionAmount)}</td>
                        <td>{r.persons.map((p) => [p.user.firstName, p.user.lastName].filter(Boolean).join(' ')).join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Tab>
        <Tab eventKey="rules" title="Prim Kuralları">
          <Card>
            <CardBody>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h6 className="mb-0">Prim / Komisyon Kuralları</h6>
                <Button size="sm" variant="primary" onClick={() => setShowRuleModal(true)}>
                  Kural Ekle
                </Button>
              </div>
              {rules.length === 0 ? (
                <p className="text-muted mb-0">Henüz kural tanımlı değil. Kural ekleyerek &quot;Tamamlanan İşleri Getir ve Prim Hesapla&quot; ile prim üretirsiniz.</p>
              ) : (
                <Table size="sm">
                  <thead>
                    <tr>
                      <th>Kural Adı</th>
                      <th>Kime uygulanır</th>
                      <th>Tetikleyici</th>
                      <th>Hesap</th>
                      <th>Matrah</th>
                      <th>Oran/Tutar</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>
                          {r.whoApplies === 'PERSON_BASED' && r.whoAppliesConfig?.userIds?.length
                            ? `Personel (${r.whoAppliesConfig.userIds.length} kişi)`
                            : r.whoApplies === 'ROLE_BASED' && r.whoAppliesConfig?.roleIds?.length
                              ? `Rol: ${r.whoAppliesConfig.roleIds.join(', ')}`
                              : 'Tümü'}
                        </td>
                        <td>{r.trigger === 'ON_CLOSING' ? 'İlan kapandı' : r.trigger}</td>
                        <td>{r.calculationType === 'PERCENT' ? '%' : r.calculationType === 'FIXED' ? 'Sabit' : 'Kademeli'}</td>
                        <td>{r.matrah === 'COMMISSION_AMOUNT' ? 'Komisyon' : r.matrah === 'SALE_AMOUNT' ? 'Satış' : r.matrah}</td>
                        <td>{r.value != null ? (r.calculationType === 'PERCENT' ? `%${r.value}` : formatMoney(r.value)) : '—'}</td>
                        <td><Badge bg={r.isActive ? 'success' : 'secondary'}>{r.isActive ? 'Aktif' : 'Pasif'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Tab>
      </Tabs>

      <Modal show={showPayModal} onHide={() => { setShowPayModal(false); setPayTarget(null) }}>
        <Modal.Header closeButton>
          <Modal.Title>Prim Ödemesi</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {payTarget && (
            <>
              <p className="mb-2">
                <strong>{[payTarget.user.firstName, payTarget.user.lastName].filter(Boolean).join(' ') || payTarget.user.email}</strong>
                <br />
                Ödenecek net: {formatMoney(payTarget.payableNet)} ₺ · Ödenen: {formatMoney(payTarget.paidAmount)} ₺ · Kalan: {formatMoney(payTarget.payableNet - payTarget.paidAmount)} ₺
              </p>
              <Form.Group className="mb-2">
                <Form.Label>Hesap (Kasa/Banka)</Form.Label>
                <Form.Select value={payAccountId} onChange={(e) => setPayAccountId(e.target.value)}>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>Ödeme yöntemi</Form.Label>
                <Form.Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                  <option value="NAKIT">Nakit</option>
                  <option value="HAVALE_EFT">Havale/EFT</option>
                  <option value="FAST">FAST</option>
                  <option value="POS">POS</option>
                </Form.Select>
              </Form.Group>
              <Form.Group>
                <Form.Label>Tutar (₺)</Form.Label>
                <Form.Control
                  type="number"
                  step="0.01"
                  min="0"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => { setShowPayModal(false); setPayTarget(null) }}>İptal</Button>
          <Button variant="primary" onClick={handlePay}>Ödeme Fişi Oluştur</Button>
        </Modal.Footer>
      </Modal>

      <Modal show={!!detailRow} onHide={() => setDetailRow(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            Prim kalemleri – {detailRow ? [detailRow.user.firstName, detailRow.user.lastName].filter(Boolean).join(' ') || detailRow.user.email : ''}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailRow && (
            <Table size="sm">
              <thead>
                <tr>
                  <th>Kural adı</th>
                  <th>İş/Kapanış tarihi</th>
                  <th>Matrah (₺)</th>
                  <th>Oran/Tutar</th>
                  <th>Tutar (₺)</th>
                </tr>
              </thead>
              <tbody>
                {detailRow.commissionItems.length === 0 ? (
                  <tr><td colSpan={5} className="text-muted">Prim kalemi yok</td></tr>
                ) : (
                  detailRow.commissionItems.map((c) => (
                    <tr key={c.id}>
                      <td>{c.ruleName ?? '—'}</td>
                      <td>{c.closingRecord ? new Date(c.closingRecord.closingDate).toLocaleDateString('tr-TR') : '—'}</td>
                      <td>{formatMoney(c.matrahAmount)}</td>
                      <td>{c.rateOrFixed != null ? (c.rateOrFixed > 0 && c.rateOrFixed <= 100 ? `%${c.rateOrFixed}` : formatMoney(c.rateOrFixed)) : '—'}</td>
                      <td>{formatMoney(c.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </Table>
          )}
        </Modal.Body>
      </Modal>

      <RuleModal
        show={showRuleModal}
        onClose={() => setShowRuleModal(false)}
        users={users}
        onSaved={() => {
          setShowRuleModal(false)
          fetch('/api/finans/closing/commission-rules').then((r) => r.json()).then((d) => setRules(Array.isArray(d) ? d : []))
        }}
      />

      <ClosingModal
        show={showClosingModal}
        onClose={() => setShowClosingModal(false)}
        periodId={periodId}
        users={users}
        onSaved={() => {
          setShowClosingModal(false)
          if (periodId && currentPeriod) {
            const start = new Date(currentPeriod.year, currentPeriod.month - 1, 1).toISOString().slice(0, 10)
            const end = new Date(currentPeriod.year, currentPeriod.month, 0).toISOString().slice(0, 10)
            fetch(`/api/finans/closing/records?periodId=${periodId}&from=${start}&to=${end}`)
              .then((r) => r.json())
              .then((d) => setClosingRecords(Array.isArray(d) ? d : []))
          }
        }}
      />
    </>
  )
}

function ClosingModal({
  show,
  onClose,
  periodId,
  users,
  onSaved,
}: {
  show: boolean
  onClose: () => void
  periodId: string
  users: User[]
  onSaved: () => void
}) {
  const [sourceType, setSourceType] = useState('SALE_DONE')
  const [closingDate, setClosingDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [saleAmount, setSaleAmount] = useState('')
  const [commissionAmount, setCommissionAmount] = useState('')
  const [userId, setUserId] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!userId) { toast.warning('Personel seçin'); return }
    const sale = parseFloat(saleAmount) || 0
    const comm = parseFloat(commissionAmount) || 0
    setSaving(true)
    fetch('/api/finans/closing/records', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        periodId: periodId || undefined,
        sourceType,
        closingDate,
        saleAmount: sale,
        commissionAmount: comm,
        persons: [{ userId, sharePercent: 100 }],
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Kapanış kaydı eklendi')
        onSaved()
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : 'Eklenemedi'))
      .finally(() => setSaving(false))
  }

  return (
    <Modal show={show} onHide={onClose}>
      <Modal.Header closeButton>
        <Modal.Title>Kapanış Kaydı Ekle</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Kaynak</Form.Label>
            <Form.Select value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
              <option value="CONTRACT_SIGNED">Sözleşme imzalandı</option>
              <option value="SALE_DONE">Satış gerçekleşti</option>
              <option value="COLLECTION">Tahsilat tamamlandı</option>
              <option value="JOB_DELIVERED">İş teslim edildi</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Kapanış tarihi</Form.Label>
            <Form.Control type="date" value={closingDate} onChange={(e) => setClosingDate(e.target.value)} required />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Satış bedeli (₺)</Form.Label>
            <Form.Control type="number" step="0.01" min="0" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Komisyon bedeli (₺)</Form.Label>
            <Form.Control type="number" step="0.01" min="0" value={commissionAmount} onChange={(e) => setCommissionAmount(e.target.value)} />
          </Form.Group>
          <Form.Group>
            <Form.Label>Personel</Form.Label>
            <Form.Select value={userId} onChange={(e) => setUserId(e.target.value)} required>
              <option value="">Seçin</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>İptal</Button>
          <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}

const ROLES_OPTIONS = ['User', 'Admin', 'Danışman', 'Müdür', 'Çağrı Merkezi']

function RuleModal({
  show,
  onClose,
  users,
  onSaved,
}: {
  show: boolean
  onClose: () => void
  users: User[]
  onSaved: () => void
}) {
  const [name, setName] = useState('')
  const [calculationType, setCalculationType] = useState('PERCENT')
  const [matrah, setMatrah] = useState('COMMISSION_AMOUNT')
  const [value, setValue] = useState('')
  const [whoApplies, setWhoApplies] = useState<'ALL' | 'ROLE_BASED' | 'PERSON_BASED'>('ALL')
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    let whoAppliesConfig: { roleIds?: string[]; userIds?: string[] } | undefined
    if (whoApplies === 'ROLE_BASED' && selectedRoleIds.length > 0) whoAppliesConfig = { roleIds: selectedRoleIds }
    if (whoApplies === 'PERSON_BASED' && selectedUserIds.length > 0) whoAppliesConfig = { userIds: selectedUserIds }
    setSaving(true)
    fetch('/api/finans/closing/commission-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        trigger: 'ON_CLOSING',
        calculationType,
        matrah,
        value: value ? parseFloat(value) : null,
        whoApplies: whoApplies === 'ALL' ? 'ROLE_BASED' : whoApplies,
        whoAppliesConfig: whoApplies === 'ALL' ? undefined : whoAppliesConfig,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Prim kuralı eklendi')
        onSaved()
      })
      .catch((e) => toast.error(e instanceof Error ? e.message : 'Eklenemedi'))
      .finally(() => setSaving(false))
  }

  return (
    <Modal show={show} onHide={onClose}>
      <Modal.Header closeButton>
        <Modal.Title>Yeni Prim Kuralı</Modal.Title>
      </Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Kural adı</Form.Label>
            <Form.Control value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: Satış Primi" required />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Hesap tipi</Form.Label>
            <Form.Select value={calculationType} onChange={(e) => setCalculationType(e.target.value)}>
              <option value="PERCENT">% Oran</option>
              <option value="FIXED">Sabit tutar</option>
              <option value="TIER">Kademeli (değişken komisyon)</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Kime uygulanır</Form.Label>
            <Form.Select value={whoApplies} onChange={(e) => setWhoApplies(e.target.value as 'ALL' | 'ROLE_BASED' | 'PERSON_BASED')}>
              <option value="ALL">Tüm personel</option>
              <option value="ROLE_BASED">Rol bazlı</option>
              <option value="PERSON_BASED">Personel bazlı</option>
            </Form.Select>
          </Form.Group>
          {whoApplies === 'ROLE_BASED' && (
            <Form.Group className="mb-2">
              <Form.Label className="small">Roller (en az bir seçin)</Form.Label>
              <div className="d-flex flex-wrap gap-2">
                {ROLES_OPTIONS.map((role) => (
                  <Form.Check
                    key={role}
                    type="checkbox"
                    id={`role-${role}`}
                    label={role}
                    checked={selectedRoleIds.includes(role)}
                    onChange={(e) => setSelectedRoleIds((prev) => (e.target.checked ? [...prev, role] : prev.filter((r) => r !== role)))}
                  />
                ))}
              </div>
            </Form.Group>
          )}
          {whoApplies === 'PERSON_BASED' && (
            <Form.Group className="mb-2">
              <Form.Label className="small">Personeller (en az bir seçin)</Form.Label>
              <Form.Select
                multiple
                value={selectedUserIds}
                onChange={(e) => setSelectedUserIds(Array.from((e.target as HTMLSelectElement).selectedOptions, (o) => o.value))}
                htmlSize={Math.min(6, users.length + 1)}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>
                ))}
              </Form.Select>
            </Form.Group>
          )}
          <Form.Group className="mb-2">
            <Form.Label>Matrah</Form.Label>
            <Form.Select value={matrah} onChange={(e) => setMatrah(e.target.value)}>
              <option value="SALE_AMOUNT">Satış bedeli</option>
              <option value="COMMISSION_AMOUNT">Komisyon bedeli</option>
              <option value="NET_COMMISSION">Net komisyon</option>
            </Form.Select>
          </Form.Group>
          <Form.Group>
            <Form.Label>{calculationType === 'PERCENT' ? 'Oran (%)' : 'Sabit tutar (₺)'}</Form.Label>
            <Form.Control
              type="number"
              step={calculationType === 'PERCENT' ? '0.01' : '0.01'}
              min="0"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={calculationType === 'PERCENT' ? 'Örn: 10' : 'Örn: 500'}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose}>İptal</Button>
          <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}
