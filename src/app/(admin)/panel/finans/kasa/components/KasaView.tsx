'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, CardBody, Col, Form, Modal, Row, Table, Tab, Tabs } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { toast } from 'react-toastify'
import AddCariModal from '../../components/AddCariModal'

type Summary = {
  todayTahsilat: number
  todayOdeme: number
  guncelKasaBakiye: number
  guncelBankaBakiye: number
  buAyNetNakit: number
  balances: { id: string; name: string; type: string; balance: number }[]
}

type Account = { id: string; name: string; type: string; currency: string; openingBalance: number }

type CashCategory = {
  id: string
  type: string
  name: string
  subcategories: { id: string; name: string }[]
}

type Transaction = {
  id: string
  receiptNo: string | null
  transactionType: string
  transactionDate: string
  paymentMethod: string
  matrah: number | null
  kdvAmount: number | null
  brutAmount: number | null
  tevkifatAmount: number | null
  stopajAmount: number | null
  netAmount: number
  description: string | null
  projectRef: string | null
  departmentRef: string | null
  kdvEntryType: string | null
  status: string
  account: { id: string; name: string; type: string }
  targetAccount: { id: string; name: string } | null
  category: { id: string; name: string } | null
  customer: { id: string; adSoyad: string; firmaAdi: string | null } | null
  cashCari: { id: string; name: string; type: string } | null
  documentType: string | null
  documentNo: string | null
}

type PersonnelExpense = {
  id: string
  expenseDate: string
  amount: number
  currency: string
  category: { name: string }
  subcategory: { name: string }
  user: { firstName: string | null; lastName: string | null; email: string }
  status: string
  createdAt: string
  description?: string | null
  projectRef?: string | null
  paymentType?: string
  hasReceipt?: boolean
  documentPath?: string | null
  hasVat?: boolean
  vatRate?: number | null
}

const TX_TYPE_LABELS: Record<string, string> = {
  GELIR: 'Gelir',
  GIDER: 'Gider',
  VIRMAN: 'Virman',
  DEVIR: 'Devir',
}
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  NAKIT: 'Nakit',
  HAVALE_EFT: 'Havale/EFT',
  FAST: 'FAST',
  POS: 'POS',
  KREDI_KARTI: 'Kredi Kartı',
  CEK: 'Çek',
  SENET: 'Senet',
}
const STATUS_LABELS: Record<string, { label: string; variant: string }> = {
  DRAFT: { label: 'Taslak', variant: 'secondary' },
  PENDING_APPROVAL: { label: 'Onay Bekliyor', variant: 'warning' },
  APPROVED: { label: 'Onaylı', variant: 'success' },
  POSTED: { label: 'Muhasebeleşti', variant: 'primary' },
}
const KDV_ENTRY_LABELS: Record<string, string> = {
  HARIC: 'Hariç',
  DAHIL: 'Dahil',
  ISTISNA: 'İstisna',
}
const PAYMENT_LABELS_EXPENSE: Record<string, string> = {
  OUT_OF_POCKET: 'Personel cebinden',
  PERSONAL_CREDIT_CARD: 'Personel kredi kartı',
  COMPANY_CARD: 'Şirket kartı',
  ADVANCE: 'Avans',
}

export default function KasaView() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [incomeCategories, setIncomeCategories] = useState<CashCategory[]>([])
  const [expenseCategories, setExpenseCategories] = useState<CashCategory[]>([])
  const [customers, setCustomers] = useState<{ id: string; adSoyad: string; firmaAdi: string | null }[]>([])
  const [caris, setCaris] = useState<{ id: string; name: string; type: string }[]>([])
  const [personnelExpenses, setPersonnelExpenses] = useState<PersonnelExpense[]>([])
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showAddAccount, setShowAddAccount] = useState(false)
  const [showAddCari, setShowAddCari] = useState(false)
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [filterFrom, setFilterFrom] = useState('')
  const [filterTo, setFilterTo] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterCustomerId, setFilterCustomerId] = useState('')
  const [filterCategoryId, setFilterCategoryId] = useState('')
  const [filterDocumentType, setFilterDocumentType] = useState('')
  const [activeTab, setActiveTab] = useState('list')
  const [expenseDetail, setExpenseDetail] = useState<PersonnelExpense | null>(null)

  const loadSummary = () => {
    const q = selectedAccountId ? `?accountId=${selectedAccountId}` : ''
    fetch(`/api/finans/summary${q}`)
      .then((r) => r.json())
      .then((data) => data.error ? null : setSummary(data))
      .catch(() => {})
  }
  const loadTransactions = () => {
    const params = new URLSearchParams()
    if (selectedAccountId) params.set('accountId', selectedAccountId)
    if (filterFrom) params.set('from', filterFrom)
    if (filterTo) params.set('to', filterTo)
    if (filterType) params.set('transactionType', filterType)
    if (filterStatus) params.set('status', filterStatus)
    if (filterCustomerId) params.set('customerId', filterCustomerId)
    if (filterCategoryId) params.set('categoryId', filterCategoryId)
    if (filterDocumentType) params.set('documentType', filterDocumentType)
    fetch(`/api/finans/transactions?${params}`)
      .then((r) => r.json())
      .then((data) => (Array.isArray(data) ? setTransactions(data) : []))
      .catch(() => setTransactions([]))
  }
  const loadPersonnelExpenses = () => {
    fetch('/api/expenses')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setPersonnelExpenses(data.filter((e: PersonnelExpense) => e.status === 'PENDING' || e.status === 'UNDER_REVIEW'))
        }
      })
      .catch(() => setPersonnelExpenses([]))
  }

  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/finans/summary').then((r) => r.json()),
      fetch('/api/finans/accounts').then((r) => r.json()),
      fetch('/api/finans/caris').then((r) => r.json()),
      fetch('/api/finans/transactions').then((r) => r.json()),
      fetch('/api/finans/cash-categories?type=INCOME').then((r) => r.json()),
      fetch('/api/finans/cash-categories?type=EXPENSE').then((r) => r.json()),
      fetch('/api/customers').then((r) => r.json()),
      fetch('/api/expenses').then((r) => r.json()),
      fetch('/api/profile').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sum, acc, carisData, tx, incCat, expCat, cust, exp, profile]) => {
        if (!sum.error) setSummary(sum)
        if (Array.isArray(acc)) setAccounts(acc)
        if (Array.isArray(carisData)) setCaris(carisData)
        if (Array.isArray(tx)) setTransactions(tx)
        if (Array.isArray(incCat)) setIncomeCategories(incCat)
        if (Array.isArray(expCat)) setExpenseCategories(expCat)
        if (Array.isArray(cust)) setCustomers(cust)
        if (Array.isArray(exp)) setPersonnelExpenses(exp.filter((e: PersonnelExpense) => e.status === 'PENDING' || e.status === 'UNDER_REVIEW'))
        if (profile?.role === 'Admin') setIsAdmin(true)
      })
      .catch(() => toast.error('Veriler yüklenemedi'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadSummary()
  }, [selectedAccountId])

  useEffect(() => {
    if (activeTab === 'list') loadTransactions()
  }, [activeTab, filterFrom, filterTo, filterType, filterStatus, filterCustomerId, filterCategoryId, filterDocumentType, selectedAccountId])

  const handleExpenseApprove = (id: string, status: 'APPROVED' | 'REJECTED') => {
    fetch(`/api/expenses/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success(status === 'APPROVED' ? 'Masraf onaylandı' : 'Masraf reddedildi')
        loadPersonnelExpenses()
        loadSummary()
      })
      .catch((e) => toast.error(e.message))
  }

  const formatMoney = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const formatDate = (s: string) => new Date(s).toLocaleDateString('tr-TR')
  const formatDateTime = (s: string) => new Date(s).toLocaleString('tr-TR')

  if (loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted">Yükleniyor...</p>
        </CardBody>
      </Card>
    )
  }

  return (
    <>
      {/* 1) ÜST ÖZET BAR */}
      <Card className="mb-4">
        <CardBody className="py-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-3">
            <h6 className="mb-0">Özet</h6>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <Form.Select
                style={{ width: 'auto', minWidth: 160 }}
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
              >
                <option value="">Seçili hesap: Tümü</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Form.Select>
              {accounts.length === 0 && (
                <span className="text-muted small">Hesap yok — sağdaki &quot;Hesap ekle&quot; ile ekleyin.</span>
              )}
              <Button size="sm" variant="soft-primary" onClick={() => setShowAddAccount(true)}>
                <IconifyIcon icon="solar:add-circle-bold" className="me-1" />
                Hesap ekle
              </Button>
            </div>
          </div>
          <Row className="g-2">
            <Col xs={6} md={4} xxl={2}>
              <div className="border rounded p-2 bg-light">
                <small className="text-muted d-block">Bugün Tahsilat (₺)</small>
                <strong className="text-success">{formatMoney(summary?.todayTahsilat ?? 0)}</strong>
              </div>
            </Col>
            <Col xs={6} md={4} xxl={2}>
              <div className="border rounded p-2 bg-light">
                <small className="text-muted d-block">Bugün Ödeme (₺)</small>
                <strong className="text-danger">{formatMoney(summary?.todayOdeme ?? 0)}</strong>
              </div>
            </Col>
            <Col xs={6} md={4} xxl={2}>
              <div className="border rounded p-2 bg-light">
                <small className="text-muted d-block">Güncel Kasa Bakiye (₺)</small>
                <strong>{formatMoney(summary?.guncelKasaBakiye ?? 0)}</strong>
              </div>
            </Col>
            <Col xs={6} md={4} xxl={2}>
              <div className="border rounded p-2 bg-light">
                <small className="text-muted d-block">Güncel Banka Bakiye (₺)</small>
                <strong>{formatMoney(summary?.guncelBankaBakiye ?? 0)}</strong>
              </div>
            </Col>
            <Col xs={6} md={4} xxl={2}>
              <div className="border rounded p-2 bg-light">
                <small className="text-muted d-block">Bu Ay Net Nakit Akışı (₺)</small>
                <strong className={((summary?.buAyNetNakit ?? 0) >= 0 ? 'text-success' : 'text-danger')}>
                  {formatMoney(summary?.buAyNetNakit ?? 0)}
                </strong>
              </div>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k ?? 'list')} className="mb-3">
        <Tab eventKey="list" title="Hareket listesi">
          <Card>
            <CardBody>
              <div className="d-flex flex-wrap gap-2 align-items-end mb-3">
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Tarih aralığı</Form.Label>
                  <div className="d-flex gap-1">
                    <Form.Control type="date" value={filterFrom} onChange={(e) => setFilterFrom(e.target.value)} size="sm" style={{ width: 140 }} />
                    <Form.Control type="date" value={filterTo} onChange={(e) => setFilterTo(e.target.value)} size="sm" style={{ width: 140 }} />
                  </div>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Hesap</Form.Label>
                  <Form.Select size="sm" style={{ width: 130 }} value={selectedAccountId} onChange={(e) => setSelectedAccountId(e.target.value)}>
                    <option value="">Tümü</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">İşlem türü</Form.Label>
                  <Form.Select size="sm" style={{ width: 120 }} value={filterType} onChange={(e) => setFilterType(e.target.value)}>
                    <option value="">Tümü</option>
                    {Object.entries(TX_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Cari</Form.Label>
                  <Form.Select size="sm" style={{ width: 140 }} value={filterCustomerId} onChange={(e) => setFilterCustomerId(e.target.value)}>
                    <option value="">Tümü</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>{c.firmaAdi || c.adSoyad}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Kategori</Form.Label>
                  <Form.Select size="sm" style={{ width: 140 }} value={filterCategoryId} onChange={(e) => setFilterCategoryId(e.target.value)}>
                    <option value="">Tümü</option>
                    {[...incomeCategories, ...expenseCategories].map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Belge türü</Form.Label>
                  <Form.Select size="sm" style={{ width: 130 }} value={filterDocumentType} onChange={(e) => setFilterDocumentType(e.target.value)}>
                    <option value="">Tümü</option>
                    <option value="EFATURA">e-Fatura</option>
                    <option value="EARSIV">e-Arşiv</option>
                    <option value="KAGIT_FATURA">Kağıt Fatura</option>
                    <option value="PERAKENDE_FIS">Perakende Fiş</option>
                    <option value="MAKBUZ">Makbuz</option>
                    <option value="GIDER_PUSULASI">Gider Pusulası</option>
                    <option value="DEKONT">Dekont</option>
                    <option value="SERBEST">Serbest</option>
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-0">
                  <Form.Label className="small mb-0">Durum</Form.Label>
                  <Form.Select size="sm" style={{ width: 140 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                    <option value="">Tümü</option>
                    {Object.entries(STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Button size="sm" variant="primary" onClick={loadTransactions}>Filtrele</Button>
              </div>
              <div className="table-responsive">
                <Table hover size="sm" className="mb-0">
                  <thead>
                    <tr>
                      <th>Tarih / Saat</th>
                      <th>Fiş No</th>
                      <th>İşlem Türü</th>
                      <th>Tahsilat</th>
                      <th>Ödeme</th>
                      <th>Ödeme Yöntemi</th>
                      <th>Hesap</th>
                      <th>Cari</th>
                      <th>Belge Türü / No</th>
                      <th>KDV Durumu</th>
                      <th>KDV Tutarı</th>
                      <th>Tevkifat/Stopaj</th>
                      <th>Net (₺)</th>
                      <th>Açıklama</th>
                      <th>Proje/Şube</th>
                      <th>Durum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.length === 0 && (
                      <tr><td colSpan={16} className="text-center text-muted py-4">Henüz hareket yok.</td></tr>
                    )}
                    {transactions.map((t) => (
                      <tr key={t.id}>
                        <td><small>{formatDateTime(t.transactionDate)}</small></td>
                        <td><small>{t.receiptNo ?? '—'}</small></td>
                        <td><small>{TX_TYPE_LABELS[t.transactionType] ?? t.transactionType}</small></td>
                        <td className="text-success">{t.transactionType === 'GELIR' ? formatMoney(t.netAmount) : '—'}</td>
                        <td className="text-danger">{t.transactionType === 'GIDER' ? formatMoney(t.netAmount) : t.transactionType === 'VIRMAN' ? formatMoney(t.netAmount) : '—'}</td>
                        <td><small>{PAYMENT_METHOD_LABELS[t.paymentMethod] ?? t.paymentMethod}</small></td>
                        <td><small>{t.account.name}{t.targetAccount ? ` → ${t.targetAccount.name}` : ''}</small></td>
                        <td><small>{t.customer ? (t.customer.firmaAdi || t.customer.adSoyad) : t.cashCari ? t.cashCari.name : '—'}</small></td>
                        <td><small>{t.documentType ?? '—'} {t.documentNo ?? ''}</small></td>
                        <td><small>{KDV_ENTRY_LABELS[(t as Transaction).kdvEntryType ?? ''] ?? '—'}</small></td>
                        <td><small>{t.kdvAmount != null ? formatMoney(t.kdvAmount) : '—'}</small></td>
                        <td><small>{(t.tevkifatAmount ?? 0) + (t.stopajAmount ?? 0) > 0 ? formatMoney((t.tevkifatAmount ?? 0) + (t.stopajAmount ?? 0)) : '—'}</small></td>
                        <td><strong>{formatMoney(t.netAmount)}</strong></td>
                        <td><small className="text-truncate d-inline-block" style={{ maxWidth: 120 }} title={t.description ?? ''}>{t.description ?? '—'}</small></td>
                        <td><small>{(t as Transaction).projectRef ?? '—'} {(t as Transaction).departmentRef ?? ''}</small></td>
                        <td>
                          <Badge bg={(STATUS_LABELS[t.status] ?? { variant: 'secondary' }).variant as string}>
                            {(STATUS_LABELS[t.status] ?? { label: t.status }).label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </CardBody>
          </Card>
        </Tab>
        <Tab eventKey="new" title="Yeni işlem">
          <KasaNewTransactionForm
            accounts={accounts}
            caris={caris}
            incomeCategories={incomeCategories}
            expenseCategories={expenseCategories}
            customers={customers}
            onSuccess={() => { loadSummary(); loadTransactions(); setActiveTab('list'); toast.success('İşlem eklendi.'); }}
            onRefreshAccounts={() => fetch('/api/finans/accounts').then((r) => r.json()).then((a) => Array.isArray(a) && setAccounts(a))}
            onRefreshCaris={() => fetch('/api/finans/caris').then((r) => r.json()).then((c) => Array.isArray(c) && setCaris(c))}
            onOpenAddCari={() => setShowAddCari(true)}
            onOpenAddAccount={() => setShowAddAccount(true)}
          />
        </Tab>
        <Tab eventKey="masraf" title="Personel masraf onay">
          <Card>
            <CardBody>
              <h6 className="mb-3">Onay bekleyen personel masrafları</h6>
              {personnelExpenses.length === 0 ? (
                <p className="text-muted mb-0">Bekleyen masraf yok.</p>
              ) : (
                <Table hover size="sm">
                  <thead>
                    <tr>
                      <th>Tarih</th>
                      <th>Personel</th>
                      <th>Kategori</th>
                      <th>Tutar</th>
                      <th>Gönderim</th>
                      <th className="text-end">İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {personnelExpenses.map((e) => (
                      <tr key={e.id}>
                        <td>{formatDate(e.expenseDate)}</td>
                        <td>{[e.user.firstName, e.user.lastName].filter(Boolean).join(' ') || e.user.email}</td>
                        <td><small>{e.category.name} / {e.subcategory.name}</small></td>
                        <td>{e.amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {e.currency}</td>
                        <td><small>{formatDateTime(e.createdAt)}</small></td>
                        <td className="text-end">
                          <Button size="sm" variant="soft-secondary" className="me-1" onClick={() => setExpenseDetail(e)}>
                            Detay
                          </Button>
                          <Button size="sm" variant="success" className="me-1" onClick={() => handleExpenseApprove(e.id, 'APPROVED')}>
                            Onayla
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => handleExpenseApprove(e.id, 'REJECTED')}>
                            Reddet
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Tab>
      </Tabs>

      {/* Personel masraf detay modal */}
      <Modal show={!!expenseDetail} onHide={() => setExpenseDetail(null)} size="lg">
        <Modal.Header closeButton>
          <Modal.Title>Masraf detayı</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {expenseDetail && (
            <>
              <Row className="g-2 mb-2">
                <Col xs={6} md={4}><strong>Masraf tarihi:</strong></Col>
                <Col xs={6} md={8}>{formatDate(expenseDetail.expenseDate)}</Col>
                <Col xs={6} md={4}><strong>Personel:</strong></Col>
                <Col xs={6} md={8}>{[expenseDetail.user.firstName, expenseDetail.user.lastName].filter(Boolean).join(' ') || expenseDetail.user.email}</Col>
                <Col xs={6} md={4}><strong>Kategori:</strong></Col>
                <Col xs={6} md={8}>{expenseDetail.category.name} / {expenseDetail.subcategory.name}</Col>
                <Col xs={6} md={4}><strong>Tutar:</strong></Col>
                <Col xs={6} md={8}>{expenseDetail.amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} {expenseDetail.currency}</Col>
                <Col xs={6} md={4}><strong>Ödeme tipi:</strong></Col>
                <Col xs={6} md={8}>{PAYMENT_LABELS_EXPENSE[expenseDetail.paymentType ?? ''] ?? expenseDetail.paymentType ?? '—'}</Col>
                <Col xs={6} md={4}><strong>KDV:</strong></Col>
                <Col xs={6} md={8}>{expenseDetail.hasVat ? `Evet %${expenseDetail.vatRate ?? 0}` : 'Yok'}</Col>
                <Col xs={6} md={4}><strong>Fatura/fiş:</strong></Col>
                <Col xs={6} md={8}>{expenseDetail.hasReceipt ? 'Var' : 'Yok'}</Col>
                {expenseDetail.projectRef && (
                  <>
                    <Col xs={6} md={4}><strong>Proje/saha:</strong></Col>
                    <Col xs={6} md={8}>{expenseDetail.projectRef}</Col>
                  </>
                )}
                {expenseDetail.description && (
                  <>
                    <Col xs={6} md={4}><strong>Açıklama:</strong></Col>
                    <Col xs={6} md={8}>{expenseDetail.description}</Col>
                  </>
                )}
                <Col xs={6} md={4}><strong>Gönderim tarihi:</strong></Col>
                <Col xs={6} md={8}>{formatDateTime(expenseDetail.createdAt)}</Col>
              </Row>
              {expenseDetail.documentPath && (
                <div className="mb-2">
                  <strong>Belge:</strong>
                  <div className="mt-1">
                    <a href={expenseDetail.documentPath} target="_blank" rel="noopener noreferrer">Belgeyi aç</a>
                    {expenseDetail.documentPath.match(/\.(jpg|jpeg|png|gif|webp)$/i) && (
                      <img src={expenseDetail.documentPath} alt="Belge" className="img-fluid mt-2 rounded" style={{ maxHeight: 200 }} />
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setExpenseDetail(null)}>Kapat</Button>
          {expenseDetail && (
            <>
              <Button variant="success" onClick={() => { handleExpenseApprove(expenseDetail.id, 'APPROVED'); setExpenseDetail(null); }}>
                Onayla
              </Button>
              <Button variant="danger" onClick={() => { handleExpenseApprove(expenseDetail.id, 'REJECTED'); setExpenseDetail(null); }}>
                Reddet
              </Button>
            </>
          )}
        </Modal.Footer>
      </Modal>

      {/* Hesap ekle modal */}
      <AddAccountModal
        show={showAddAccount}
        onHide={() => setShowAddAccount(false)}
        onSuccess={() => {
          fetch('/api/finans/accounts').then((r) => r.json()).then((a) => Array.isArray(a) && setAccounts(a))
          setShowAddAccount(false)
          toast.success('Hesap eklendi.')
        }}
      />

      {/* Muhasebe cari ekle modal */}
      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={() => {
          fetch('/api/finans/caris').then((r) => r.json()).then((c) => Array.isArray(c) && setCaris(c))
          setShowAddCari(false)
          toast.success('Cari eklendi.')
        }}
      />
    </>
  )
}

function AddAccountModal({ show, onHide, onSuccess }: { show: boolean; onHide: () => void; onSuccess: () => void }) {
  const [name, setName] = useState('')
  const [type, setType] = useState('KASA')
  const [currency, setCurrency] = useState('TRY')
  const [openingBalance, setOpeningBalance] = useState('')
  const [saving, setSaving] = useState(false)
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) { toast.warning('Hesap adı girin'); return }
    setSaving(true)
    fetch('/api/finans/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: name.trim(), type, currency, openingBalance: parseFloat(openingBalance || '0') || 0 }),
    })
      .then((r) => r.json())
      .then((data) => { if (data.error) throw new Error(data.error); onSuccess(); setName(''); setOpeningBalance(''); })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }
  return (
    <Modal show={show} onHide={onHide}>
      <Modal.Header closeButton><Modal.Title>Hesap ekle</Modal.Title></Modal.Header>
      <Form onSubmit={handleSubmit}>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Hesap adı *</Form.Label>
            <Form.Control value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn: Kasa TL, Banka Ziraat" required />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Hesap türü</Form.Label>
            <Form.Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="KASA">Kasa</option>
              <option value="BANKA">Banka</option>
              <option value="POS">POS</option>
              <option value="CECK_SENET">Çek/Senet Portföy</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Para birimi</Form.Label>
            <Form.Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              <option value="TRY">₺ TRY</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </Form.Select>
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Açılış bakiyesi</Form.Label>
            <Form.Control type="text" inputMode="decimal" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} placeholder="0" />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onHide}>İptal</Button>
          <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Ekleniyor...' : 'Ekle'}</Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}

function KasaNewTransactionForm({
  accounts,
  caris,
  incomeCategories,
  expenseCategories,
  customers,
  onSuccess,
  onRefreshAccounts,
  onRefreshCaris,
  onOpenAddCari,
  onOpenAddAccount,
}: {
  accounts: Account[]
  caris: { id: string; name: string; type: string }[]
  incomeCategories: CashCategory[]
  expenseCategories: CashCategory[]
  customers: { id: string; adSoyad: string; firmaAdi: string | null }[]
  onSuccess: () => void
  onRefreshAccounts: () => void
  onRefreshCaris: () => void
  onOpenAddCari: () => void
  onOpenAddAccount: () => void
}) {
  const [transactionType, setTransactionType] = useState<'GELIR' | 'GIDER' | 'VIRMAN' | 'DEVIR'>('GELIR')
  const [accountId, setAccountId] = useState('')
  const [targetAccountId, setTargetAccountId] = useState('')
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().slice(0, 10))
  const [valueDate, setValueDate] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('NAKIT')
  const [cariType, setCariType] = useState('')
  const [cariValue, setCariValue] = useState('') // "crm-{id}" veya "muhasebe-{id}"
  const [categoryId, setCategoryId] = useState('')
  const [subcategoryId, setSubcategoryId] = useState('')
  const [projectRef, setProjectRef] = useState('')
  const [departmentRef, setDepartmentRef] = useState('')
  const [documentType, setDocumentType] = useState('')
  const [documentNo, setDocumentNo] = useState('')
  const [documentDate, setDocumentDate] = useState('')
  const [vknTckn, setVknTckn] = useState('')
  const [description, setDescription] = useState('')
  const [tutar, setTutar] = useState('')
  const [kdvEntryType, setKdvEntryType] = useState<'HARIC' | 'DAHIL' | 'ISTISNA'>('HARIC')
  const [kdvRate, setKdvRate] = useState(18)
  const [tevkifatVar, setTevkifatVar] = useState(false)
  const [tevkifatPay, setTevkifatPay] = useState(2)
  const [tevkifatPayda, setTevkifatPayda] = useState(10)
  const [stopajVar, setStopajVar] = useState(false)
  const [stopajRate, setStopajRate] = useState(20)
  const [damgaAmount, setDamgaAmount] = useState('')
  const [saving, setSaving] = useState(false)

  const categories = transactionType === 'GELIR' ? incomeCategories : expenseCategories
  const selectedCategory = categories.find((c) => c.id === categoryId)
  const subcategories = selectedCategory?.subcategories ?? []

  const round2 = (n: number) => Math.round(n * 100) / 100
  const tNum = parseFloat(tutar.replace(',', '.')) || 0
  const rate = kdvRate || 0
  const fromNet = (net: number) => ({ matrah: round2(net), kdv: round2(net * (rate / 100)), brut: round2(net * (1 + rate / 100)) })
  const fromBrut = (brut: number) => {
    const b = round2(brut)
    const matrah = round2(b / (1 + rate / 100))
    return { matrah, kdv: round2(b - matrah), brut: b }
  }
  let matrah = 0; let kdv = 0; let brut = 0; let tevkifat = 0; let stopaj = 0; let damgaVal = 0
  if (transactionType === 'GELIR' || transactionType === 'GIDER') {
    if (kdvEntryType === 'DAHIL') {
      const r = fromBrut(tNum)
      matrah = r.matrah; kdv = r.kdv; brut = r.brut
    } else if (kdvEntryType === 'ISTISNA' || rate === 0) {
      matrah = round2(tNum); kdv = 0; brut = round2(tNum)
    } else {
      const r = fromNet(tNum)
      matrah = r.matrah; kdv = r.kdv; brut = r.brut
    }
    tevkifat = tevkifatVar ? round2(kdv * (tevkifatPay / tevkifatPayda)) : 0
    stopaj = stopajVar ? round2(matrah * (stopajRate / 100)) : 0
    damgaVal = parseFloat(damgaAmount.replace(',', '.')) || 0
  }
  const netOzet = round2(brut - tevkifat - stopaj - damgaVal)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(tutar.replace(',', '.'))
    if (!accountId || !transactionDate) {
      toast.warning('Hesap ve tarih zorunlu')
      return
    }
    if (transactionType === 'VIRMAN' && (!targetAccountId || targetAccountId === accountId)) {
      toast.warning('Virman için farklı hedef hesap seçin')
      return
    }
    if (transactionType !== 'VIRMAN' && transactionType !== 'DEVIR' && (isNaN(amount) || amount <= 0)) {
      toast.warning('Geçerli tutar girin')
      return
    }
    setSaving(true)
    const payload: Record<string, unknown> = {
      transactionType,
      accountId,
      transactionDate,
      paymentMethod,
      status: 'DRAFT',
      tutar: transactionType === 'VIRMAN' || transactionType === 'DEVIR' ? amount : amount,
      kdvEntryType,
      kdvRate,
      tevkifatVar,
      tevkifatPay,
      tevkifatPayda,
      stopajVar,
      stopajRate,
    }
    if (targetAccountId) payload.targetAccountId = targetAccountId
    if (valueDate) payload.valueDate = valueDate
    if (cariType) payload.cariType = cariType
    if (cariValue.startsWith('crm-')) payload.customerId = cariValue.slice(4)
    else if (cariValue.startsWith('muhasebe-')) payload.cashCariId = cariValue.slice(9)
    if (categoryId) payload.categoryId = categoryId
    if (subcategoryId) payload.subcategoryId = subcategoryId
    if (projectRef) payload.projectRef = projectRef
    if (departmentRef) payload.departmentRef = departmentRef
    if (documentType) payload.documentType = documentType
    if (documentNo) payload.documentNo = documentNo
    if (documentDate) payload.documentDate = documentDate
    if (vknTckn) payload.vknTckn = vknTckn
    if (description) payload.description = description
    if (damgaAmount && parseFloat(damgaAmount) > 0) payload.damgaAmount = parseFloat(damgaAmount.replace(',', '.'))
    if (transactionType === 'GELIR' || transactionType === 'GIDER') {
      payload.tutarGirisTipi = kdvEntryType === 'DAHIL' ? 'DAHIL' : 'HARIC'
    }
    fetch('/api/finans/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        onSuccess()
        setTutar('')
        setDescription('')
        setDocumentNo('')
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setSaving(false))
  }

  return (
    <Card>
      <CardBody>
        <Form onSubmit={handleSubmit}>
          <Form.Group className="mb-3">
            <Form.Label>İşlem tipi</Form.Label>
            <div className="d-flex flex-wrap gap-3">
              {(['GELIR', 'GIDER', 'VIRMAN', 'DEVIR'] as const).map((t) => (
                <Form.Check
                  key={t}
                  type="radio"
                  id={`type-${t}`}
                  name="transactionType"
                  label={TX_TYPE_LABELS[t]}
                  checked={transactionType === t}
                  onChange={() => { setTransactionType(t); setCategoryId(''); setSubcategoryId(''); }}
                />
              ))}
            </div>
          </Form.Group>
          <Row>
            <Col md={6}>
              <div className="d-flex align-items-end gap-2 mb-2">
                <Form.Group className="flex-grow-1 mb-0">
                  <Form.Label>Hesap türü / Hesap seçimi *</Form.Label>
                  <Form.Select value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
                    <option value="">Seçiniz</option>
                    {['KASA', 'BANKA', 'POS', 'CECK_SENET'].map((t) => {
                      const list = accounts.filter((a) => a.type === t)
                      if (list.length === 0) return null
                      const label = { KASA: 'Kasa', BANKA: 'Banka', POS: 'POS', CECK_SENET: 'Çek/Senet' }[t]
                      return (
                        <optgroup key={t} label={label}>
                          {list.map((a) => (
                            <option key={a.id} value={a.id}>{a.name}</option>
                          ))}
                        </optgroup>
                      )
                    })}
                  </Form.Select>
                </Form.Group>
                <Button type="button" variant="soft-secondary" size="sm" onClick={onOpenAddAccount} className="mb-0">
                  Hesap ekle
                </Button>
              </div>
            </Col>
            {(transactionType === 'VIRMAN') && (
              <Col md={6}>
                <Form.Group className="mb-2">
                  <Form.Label>Hedef hesap *</Form.Label>
                  <Form.Select value={targetAccountId} onChange={(e) => setTargetAccountId(e.target.value)} required>
                    <option value="">Seçiniz</option>
                    {accounts.filter((a) => a.id !== accountId).map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            )}
          </Row>
          <Row>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>İşlem tarihi *</Form.Label>
                <Form.Control type="date" value={transactionDate} onChange={(e) => setTransactionDate(e.target.value)} required />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Valör tarihi (banka)</Form.Label>
                <Form.Control type="date" value={valueDate} onChange={(e) => setValueDate(e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Ödeme yöntemi</Form.Label>
                <Form.Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                  {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          {(transactionType === 'GELIR' || transactionType === 'GIDER') && (
            <>
              <Form.Group className="mb-2">
                <Form.Label>Cari tipi</Form.Label>
                <Form.Select value={cariType} onChange={(e) => setCariType(e.target.value)}>
                  <option value="">Seçiniz</option>
                  <option value="Musteri">Müşteri</option>
                  <option value="Tedarikci">Tedarikçi</option>
                  <option value="Personel">Personel</option>
                  <option value="ResmiKurum">Resmi Kurum</option>
                  <option value="Diger">Diğer</option>
                </Form.Select>
              </Form.Group>
              <div className="d-flex align-items-end gap-2 mb-2">
                <Form.Group className="flex-grow-1 mb-0">
                  <Form.Label>Cari seçimi (CRM müşterileri + muhasebe havuzu)</Form.Label>
                  <Form.Select value={cariValue} onChange={(e) => setCariValue(e.target.value)}>
                    <option value="">Seçiniz</option>
                    <optgroup label="CRM Müşterileri">
                      {customers.map((c) => (
                        <option key={`crm-${c.id}`} value={`crm-${c.id}`}>{c.firmaAdi || c.adSoyad}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Muhasebe Cari">
                      {caris.map((c) => (
                        <option key={`muhasebe-${c.id}`} value={`muhasebe-${c.id}`}>{c.name}</option>
                      ))}
                    </optgroup>
                  </Form.Select>
                </Form.Group>
                <Button type="button" variant="soft-secondary" size="sm" onClick={onOpenAddCari} className="mb-0">
                  Buraya cari ekle (muhasebe)
                </Button>
              </div>
              {cariType === 'Diger' && (
                <Form.Group className="mb-2">
                  <Form.Label>Diğer cari açıklama</Form.Label>
                  <Form.Control as="textarea" rows={1} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Cari tipi Diğer ise açıklama girin" />
                </Form.Group>
              )}
              <Row>
                <Col md={6}>
                  <Form.Group className="mb-2">
                    <Form.Label>Kategori</Form.Label>
                    <Form.Select value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubcategoryId(''); }}>
                      <option value="">Seçiniz</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group className="mb-2">
                    <Form.Label>Alt kategori</Form.Label>
                    <Form.Select value={subcategoryId} onChange={(e) => setSubcategoryId(e.target.value)} disabled={!categoryId}>
                      <option value="">Seçiniz</option>
                      {subcategories.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              {selectedCategory && (selectedCategory.name === 'Diğer Gider' || selectedCategory.name === 'Diğer Gelir' || selectedCategory.name.includes('Diğer')) && (
                <div className="alert alert-light border mb-2 py-2">
                  <strong>Diğer kategorisi:</strong> Açıklama alanını doldurun (aşağıda).
                </div>
              )}
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>Proje / Şube / Departman</Form.Label>
                    <Form.Control value={projectRef} onChange={(e) => setProjectRef(e.target.value)} placeholder="Proje veya şube" />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>Departman</Form.Label>
                    <Form.Control value={departmentRef} onChange={(e) => setDepartmentRef(e.target.value)} placeholder="Departman" />
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-2">
                <Form.Label>Belge türü</Form.Label>
                <Form.Select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                  <option value="">Seçiniz</option>
                  <option value="EFATURA">e-Fatura</option>
                  <option value="EARSIV">e-Arşiv</option>
                  <option value="KAGIT_FATURA">Kağıt Fatura</option>
                  <option value="PERAKENDE_FIS">Perakende Satış Fişi</option>
                  <option value="MAKBUZ">Makbuz</option>
                  <option value="GIDER_PUSULASI">Gider Pusulası</option>
                  <option value="DEKONT">Dekont</option>
                  <option value="SERBEST">Serbest Belge</option>
                </Form.Select>
              </Form.Group>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>Belge no / Seri</Form.Label>
                    <Form.Control value={documentNo} onChange={(e) => setDocumentNo(e.target.value)} placeholder="Belge no" />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>Belge tarihi</Form.Label>
                    <Form.Control type="date" value={documentDate} onChange={(e) => setDocumentDate(e.target.value)} />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>VKN / TCKN</Form.Label>
                    <Form.Control value={vknTckn} onChange={(e) => setVknTckn(e.target.value)} placeholder="Vergi no / TC kimlik" />
                  </Form.Group>
                </Col>
              </Row>
              <Form.Group className="mb-2">
                <Form.Label>Tutar (₺) *</Form.Label>
                <Form.Control
                  type="text"
                  inputMode="decimal"
                  value={tutar}
                  onChange={(e) => setTutar(e.target.value)}
                  placeholder="0,00"
                  required={transactionType !== 'DEVIR'}
                />
              </Form.Group>
              <Row>
                <Col md={4}>
                  <Form.Group className="mb-2">
                    <Form.Label>KDV girişi</Form.Label>
                    <Form.Select value={kdvEntryType} onChange={(e) => setKdvEntryType(e.target.value as 'HARIC' | 'DAHIL' | 'ISTISNA')}>
                      <option value="HARIC">KDV Hariç</option>
                      <option value="DAHIL">KDV Dahil</option>
                      <option value="ISTISNA">KDV İstisna</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                {kdvEntryType !== 'ISTISNA' && (
                  <Col md={4}>
                    <Form.Group className="mb-2">
                      <Form.Label>KDV oranı %</Form.Label>
                      <Form.Select value={kdvRate} onChange={(e) => setKdvRate(Number(e.target.value))}>
                        <option value={1}>%1</option>
                        <option value={8}>%8</option>
                        <option value={10}>%10</option>
                        <option value={18}>%18</option>
                        <option value={20}>%20</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>
                )}
              </Row>
              <Form.Check type="checkbox" id="tevkifat" label="Tevkifat var" checked={tevkifatVar} onChange={(e) => setTevkifatVar(e.target.checked)} className="mb-2" />
              {tevkifatVar && (
                <Row>
                  <Col md={2}>
                    <Form.Group className="mb-2">
                      <Form.Label>Pay</Form.Label>
                      <Form.Control type="number" min={0} value={tevkifatPay} onChange={(e) => setTevkifatPay(Number(e.target.value))} />
                    </Form.Group>
                  </Col>
                  <Col md={2}>
                    <Form.Group className="mb-2">
                      <Form.Label>Payda</Form.Label>
                      <Form.Control type="number" min={1} value={tevkifatPayda} onChange={(e) => setTevkifatPayda(Number(e.target.value))} />
                    </Form.Group>
                  </Col>
                </Row>
              )}
              <Form.Check type="checkbox" id="stopaj" label="Stopaj var" checked={stopajVar} onChange={(e) => setStopajVar(e.target.checked)} className="mb-2" />
              {stopajVar && (
                <Form.Group className="mb-2">
                  <Form.Label>Stopaj oranı %</Form.Label>
                  <Form.Control type="number" min={0} max={100} value={stopajRate} onChange={(e) => setStopajRate(Number(e.target.value))} style={{ maxWidth: 100 }} />
                </Form.Group>
              )}
              <Form.Group className="mb-2">
                <Form.Label>Damga vergisi (₺)</Form.Label>
                <Form.Control type="text" inputMode="decimal" value={damgaAmount} onChange={(e) => setDamgaAmount(e.target.value)} placeholder="Opsiyonel" />
              </Form.Group>
              {(transactionType === 'GELIR' || transactionType === 'GIDER') && tNum > 0 && (
                <Card className="mb-3 bg-light">
                  <CardBody className="py-2">
                    <h6 className="mb-2">Muhasebe özeti (işlem kırılımı)</h6>
                    <Row className="small g-1">
                      <Col xs={6}>Mal/Hizmet bedeli (matrah):</Col>
                      <Col xs={6} className="text-end">{matrah.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col>
                      <Col xs={6}>KDV tutarı:</Col>
                      <Col xs={6} className="text-end">{kdv.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col>
                      <Col xs={6}>KDV dahil toplam (brüt):</Col>
                      <Col xs={6} className="text-end">{brut.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col>
                      {tevkifat > 0 && (<><Col xs={6}>Tevkifat tutarı:</Col><Col xs={6} className="text-end">{tevkifat.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col></>)}
                      {stopaj > 0 && (<><Col xs={6}>Stopaj tutarı:</Col><Col xs={6} className="text-end">{stopaj.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col></>)}
                      {damgaVal > 0 && (<><Col xs={6}>Damga vergisi:</Col><Col xs={6} className="text-end">{damgaVal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</Col></>)}
                      <Col xs={6}><strong>Tahsil/Ödenecek net:</strong></Col>
                      <Col xs={6} className="text-end"><strong>{netOzet.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</strong></Col>
                    </Row>
                  </CardBody>
                </Card>
              )}
            </>
          )}
          {(transactionType === 'VIRMAN' || transactionType === 'DEVIR') && (
            <Form.Group className="mb-2">
              <Form.Label>Tutar (₺) *</Form.Label>
              <Form.Control type="text" inputMode="decimal" value={tutar} onChange={(e) => setTutar(e.target.value)} placeholder="0,00" required />
            </Form.Group>
          )}
          <Form.Group className="mb-3">
            <Form.Label>Açıklama</Form.Label>
            <Form.Control as="textarea" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Form.Group>
          <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet (Taslak)'}</Button>
        </Form>
      </CardBody>
    </Card>
  )
}
