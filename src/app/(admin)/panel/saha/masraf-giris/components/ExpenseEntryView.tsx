'use client'

import { useEffect, useState } from 'react'
import { Badge, Button, Card, CardBody, Col, Form, Row, Table } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { toast } from 'react-toastify'

type Subcategory = { id: string; name: string; order: number }
type Category = { id: string; name: string; code: string | null; order: number; subcategories: Subcategory[] }

type Expense = {
  id: string
  expenseDate: string
  amount: number
  currency: string
  hasVat: boolean
  vatRate: number | null
  hasReceipt: boolean
  documentPath: string | null
  projectRef: string | null
  description: string | null
  paymentType: string
  status: string
  category: { id: string; name: string }
  subcategory: { id: string; name: string }
  user: { id: string; firstName: string | null; lastName: string | null; email: string }
  createdAt: string
}

const STATUS_LABELS: Record<string, { label: string; variant: string }> = {
  PENDING: { label: 'Gönderilen', variant: 'secondary' },
  UNDER_REVIEW: { label: 'İnceleniyor', variant: 'warning' },
  APPROVED: { label: 'Tamamlandı', variant: 'success' },
  REJECTED: { label: 'Reddedildi', variant: 'danger' },
}

const PAYMENT_LABELS: Record<string, string> = {
  OUT_OF_POCKET: 'Personel cebinden',
  PERSONAL_CREDIT_CARD: 'Personel kredi kartı',
  COMPANY_CARD: 'Şirket kartı',
  ADVANCE: 'Avans',
}

const CURRENCY_SYMBOLS: Record<string, string> = { TRY: '₺', USD: '$', EUR: '€' }
const CURRENCIES = [{ value: 'TRY', label: '₺ TRY' }, { value: 'USD', label: '$ USD' }, { value: 'EUR', label: '€ EUR' }]
const VAT_RATES = [0, 1, 8, 10, 18, 20]

export default function ExpenseEntryView() {
  const [categories, setCategories] = useState<Category[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [expenseDate, setExpenseDate] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [subcategoryId, setSubcategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [currency, setCurrency] = useState('TRY')
  const [hasVat, setHasVat] = useState(false)
  const [vatRate, setVatRate] = useState<string>('18')
  const [hasReceipt, setHasReceipt] = useState(false)
  const [documentFile, setDocumentFile] = useState<File | null>(null)
  const [projectRef, setProjectRef] = useState('')
  const [description, setDescription] = useState('')
  const [paymentType, setPaymentType] = useState('OUT_OF_POCKET')

  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/expenses/categories').then((r) => r.json()),
      fetch('/api/expenses').then((r) => r.json()),
    ])
      .then(([catData, expData]) => {
        if (Array.isArray(catData)) {
          const sorted = [...catData].sort((a: Category, b: Category) => {
            if (a.name === 'Diğer') return 1
            if (b.name === 'Diğer') return -1
            return (a.order ?? 0) - (b.order ?? 0)
          })
          setCategories(sorted)
        }
        if (Array.isArray(expData)) setExpenses(expData)
      })
      .catch(() => toast.error('Veriler yüklenemedi'))
      .finally(() => setLoading(false))
  }, [])

  const selectedCategory = categories.find((c) => c.id === categoryId)
  const subcategories = selectedCategory?.subcategories ?? []
  const isOtherCategory = selectedCategory?.name === 'Diğer'

  const handleCategoryChange = (id: string) => {
    setCategoryId(id)
    setSubcategoryId('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!expenseDate || !categoryId || !subcategoryId || !amount.trim()) {
      toast.warning('Masraf tarihi, kategori, alt kategori ve tutar zorunludur.')
      return
    }
    const numAmount = parseFloat(amount.replace(',', '.'))
    if (isNaN(numAmount) || numAmount < 0) {
      toast.warning('Geçerli bir tutar girin.')
      return
    }
    if (isOtherCategory && !description.trim()) {
      toast.warning('"Diğer" kategorisinde açıklama zorunludur.')
      return
    }
    setSaving(true)
    let documentPath: string | undefined
    if (documentFile) {
      const fd = new FormData()
      fd.append('file', documentFile)
      const up = await fetch('/api/upload', { method: 'POST', body: fd })
      const upData = await up.json()
      if (upData.error || !upData.files?.[0]?.url) {
        toast.error(upData.error || 'Belge yüklenemedi')
        setSaving(false)
        return
      }
      documentPath = upData.files[0].url
    }
    fetch('/api/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expenseDate,
        categoryId,
        subcategoryId,
        amount: numAmount,
        currency,
        hasVat,
        vatRate: hasVat ? parseFloat(vatRate) : undefined,
        hasReceipt,
        documentPath,
        projectRef: projectRef.trim() || undefined,
        description: description.trim() || undefined,
        paymentType,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Masraf talebi gönderildi.')
        setExpenseDate('')
        setCategoryId('')
        setSubcategoryId('')
        setAmount('')
        setDescription('')
        setProjectRef('')
        setDocumentFile(null)
        return fetch('/api/expenses').then((r) => r.json())
      })
      .then((list) => {
        if (Array.isArray(list)) setExpenses(list)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const formatDate = (s: string) => new Date(s).toLocaleDateString('tr-TR')
  const formatDateTime = (s: string) => new Date(s).toLocaleString('tr-TR')
  const userName = (e: Expense) => [e.user.firstName, e.user.lastName].filter(Boolean).join(' ') || e.user.email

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
      <Row>
        <Col xl={5}>
          <Card className="mb-4">
            <CardBody>
              <h5 className="mb-3">
                <IconifyIcon icon="solar:document-add-bold" className="me-1" />
                Yeni masraf talebi
              </h5>
              <p className="text-muted small mb-3">
                Masrafınızı girin. Talepleriniz en son gönderilen üstte listelenir; inceleme ve onay süreci ileride muhasebe arayüzünde yönetilecektir.
              </p>
              <Form onSubmit={handleSubmit}>
                <Form.Group className="mb-2">
                  <Form.Label>Masraf tarihi *</Form.Label>
                  <Form.Control
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    required
                  />
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label>Kategori *</Form.Label>
                  <Form.Select value={categoryId} onChange={(e) => handleCategoryChange(e.target.value)} required>
                    <option value="">Seçiniz</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label>Alt kategori *</Form.Label>
                  <Form.Select
                    value={subcategoryId}
                    onChange={(e) => setSubcategoryId(e.target.value)}
                    required
                    disabled={!categoryId}
                  >
                    <option value="">Seçiniz</option>
                    {subcategories.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
                <Row>
                  <Col xs={7}>
                    <Form.Group className="mb-2">
                      <Form.Label>Tutar *</Form.Label>
                      <Form.Control
                        type="text"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col xs={5}>
                    <Form.Group className="mb-2">
                      <Form.Label>Para birimi</Form.Label>
                      <Form.Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                        {CURRENCIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </Form.Select>
                    </Form.Group>
                  </Col>
                </Row>
                <Form.Group className="mb-2">
                  <Form.Check
                    type="checkbox"
                    id="hasVat"
                    label="KDV var"
                    checked={hasVat}
                    onChange={(e) => setHasVat(e.target.checked)}
                  />
                </Form.Group>
                {hasVat && (
                  <Form.Group className="mb-2">
                    <Form.Label>KDV oranı (%)</Form.Label>
                    <Form.Select value={vatRate} onChange={(e) => setVatRate(e.target.value)}>
                      {VAT_RATES.map((r) => (
                        <option key={r} value={r}>{r}%</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                )}
                <Form.Group className="mb-2">
                  <Form.Check
                    type="checkbox"
                    id="hasReceipt"
                    label="Fatura / fiş var"
                    checked={hasReceipt}
                    onChange={(e) => setHasReceipt(e.target.checked)}
                  />
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label>Belge yükleme (foto / PDF)</Form.Label>
                  <Form.Control
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setDocumentFile((e.target as HTMLInputElement).files?.[0] ?? null)}
                  />
                  {documentFile && <small className="text-muted d-block mt-1">{documentFile.name}</small>}
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label>Proje / saha / iş emri</Form.Label>
                  <Form.Control
                    value={projectRef}
                    onChange={(e) => setProjectRef(e.target.value)}
                    placeholder="Opsiyonel"
                  />
                </Form.Group>
                <Form.Group className="mb-2">
                  <Form.Label>Açıklama {isOtherCategory && '*'}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={isOtherCategory ? 'Zorunlu (Diğer kategorisi)' : 'Opsiyonel'}
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Ödeme tipi *</Form.Label>
                  <Form.Select value={paymentType} onChange={(e) => setPaymentType(e.target.value)} required>
                    <option value="OUT_OF_POCKET">{PAYMENT_LABELS.OUT_OF_POCKET}</option>
                    <option value="PERSONAL_CREDIT_CARD">{PAYMENT_LABELS.PERSONAL_CREDIT_CARD}</option>
                    <option value="COMPANY_CARD">{PAYMENT_LABELS.COMPANY_CARD}</option>
                    <option value="ADVANCE">{PAYMENT_LABELS.ADVANCE}</option>
                  </Form.Select>
                </Form.Group>
                <Button type="submit" variant="primary" disabled={saving}>
                  {saving ? 'Gönderiliyor...' : 'Talep gönder'}
                </Button>
              </Form>
            </CardBody>
          </Card>
        </Col>
        <Col xl={7}>
          <Card>
            <CardBody>
              <h5 className="mb-3">
                <IconifyIcon icon="solar:list-bold" className="me-1" />
                Gönderilen talepler
              </h5>
              <p className="text-muted small mb-3">
                En son gönderilen en üstte. İnceleniyor / Tamamlandı / Reddedildi durumları ileride muhasebe arayüzünde güncellenecek.
              </p>
              {expenses.length === 0 ? (
                <p className="text-muted mb-0">Henüz masraf talebi yok. Sol taraftan ekleyebilirsiniz.</p>
              ) : (
                <div className="table-responsive">
                  <Table hover className="table-centered mb-0">
                    <thead>
                      <tr>
                        <th>Tarih</th>
                        <th>Kategori / Alt</th>
                        <th>Tutar</th>
                        <th>Ödeme</th>
                        <th>Durum</th>
                        <th>Personel</th>
                        <th>Gönderim</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenses.map((e) => (
                        <tr key={e.id}>
                          <td>{formatDate(e.expenseDate)}</td>
                          <td>
                            <span className="d-block fw-medium">{e.category.name}</span>
                            <small className="text-muted">{e.subcategory.name}</small>
                          </td>
                          <td>
                            {CURRENCY_SYMBOLS[e.currency] ?? e.currency} {e.amount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                          </td>
                          <td><small>{PAYMENT_LABELS[e.paymentType] ?? e.paymentType}</small></td>
                          <td>
                            <Badge bg={(STATUS_LABELS[e.status] ?? { variant: 'secondary' }).variant as string}>
                              {(STATUS_LABELS[e.status] ?? { label: e.status }).label}
                            </Badge>
                          </td>
                          <td><small>{userName(e)}</small></td>
                          <td><small className="text-muted">{formatDateTime(e.createdAt)}</small></td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              )}
            </CardBody>
          </Card>
        </Col>
      </Row>
    </>
  )
}
