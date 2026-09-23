'use client'

import { useEffect, useState } from 'react'
import { Button, Col, Form, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_OPTIONS: Record<string, string> = {
  DRAFT: 'Taslak',
  ACTIVE: 'Aktif',
  EXPIRING_SOON: 'Süresi Yaklaşıyor',
  RENEWAL_PENDING: 'Yenileme Bekliyor',
  TERMINATION_PENDING: 'Fesih Bekliyor',
  TERMINATED: 'Feshedildi',
  CANCELLED: 'İptal',
}

type Props = {
  properties: { id: string; title: string }[]
  caris: { id: string; name: string }[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  accounts: { id: string; name: string }[]
  editId: string | null
  onOpenAddCari?: (target: 'landlord' | 'tenant') => void
  newCariIdForLandlord?: string | null
  newCariIdForTenant?: string | null
  onConsumeNewCariLandlord?: () => void
  onConsumeNewCariTenant?: () => void
  onSuccess: () => void
  onCancel: () => void
}

export default function KontratForm({
  properties,
  caris,
  users,
  accounts,
  editId,
  onOpenAddCari,
  newCariIdForLandlord,
  newCariIdForTenant,
  onConsumeNewCariLandlord,
  onConsumeNewCariTenant,
  onSuccess,
  onCancel,
}: Props) {
  const [loading, setLoading] = useState(!!editId)
  const [saving, setSaving] = useState(false)
  const [contractNo, setContractNo] = useState('')
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [pdfDocType, setPdfDocType] = useState('ANA_SOZLESME')
  const [form, setForm] = useState({
    propertyId: '',
    landlordCariId: '',
    tenantCariId: '',
    contractType: 'KONUT',
    startDate: '',
    endDate: '',
    durationMonths: '12',
    autoRenewal: false,
    notes: '',
    monthlyRent: '',
    currency: 'TRY',
    hasVat: false,
    depositAmount: '',
    paymentDay: '5',
    accountId: '',
    paymentMethod: 'HAVALE_EFT',
    increaseType: 'TUFE',
    increaseRate: '',
    increaseApplyDate: '',
    status: 'DRAFT',
    assignedUserId: '',
    terminationRequestDate: '',
    terminationReason: '',
    evacuationDate: '',
    depositRefundAmount: '',
    depositDeductionAmount: '',
    depositRefundDate: '',
  })

  const update = (k: string, v: string | boolean) => setForm((f) => ({ ...f, [k]: v }))

  useEffect(() => {
    if (newCariIdForLandlord && onConsumeNewCariLandlord) {
      setForm((f) => ({ ...f, landlordCariId: newCariIdForLandlord }))
      onConsumeNewCariLandlord()
    }
  }, [newCariIdForLandlord, onConsumeNewCariLandlord])

  useEffect(() => {
    if (newCariIdForTenant && onConsumeNewCariTenant) {
      setForm((f) => ({ ...f, tenantCariId: newCariIdForTenant }))
      onConsumeNewCariTenant()
    }
  }, [newCariIdForTenant, onConsumeNewCariTenant])

  useEffect(() => {
    if (!editId) { setLoading(false); return }
    fetch(`/api/kira/kontratlar/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setContractNo(d.contractNo || '')
        const dt = (x: unknown) => (x ? new Date(String(x)).toISOString().slice(0, 10) : '')
        setForm({
          propertyId: d.propertyId ?? '',
          landlordCariId: d.landlordCariId ?? '',
          tenantCariId: d.tenantCariId ?? '',
          contractType: d.contractType ?? 'KONUT',
          startDate: dt(d.startDate),
          endDate: dt(d.endDate),
          durationMonths: d.durationMonths != null ? String(d.durationMonths) : '12',
          autoRenewal: !!d.autoRenewal,
          notes: d.notes ?? '',
          monthlyRent: d.monthlyRent != null ? String(d.monthlyRent) : '',
          currency: d.currency ?? 'TRY',
          hasVat: !!d.hasVat,
          depositAmount: d.depositAmount != null ? String(d.depositAmount) : '',
          paymentDay: d.paymentDay != null ? String(d.paymentDay) : '5',
          accountId: d.accountId ?? '',
          paymentMethod: d.paymentMethod ?? 'HAVALE_EFT',
          increaseType: d.increaseType ?? 'TUFE',
          increaseRate: d.increaseRate != null ? String(d.increaseRate) : '',
          increaseApplyDate: dt(d.increaseApplyDate),
          status: d.status ?? 'DRAFT',
          assignedUserId: d.assignedUserId ?? '',
          terminationRequestDate: dt(d.terminationRequestDate),
          terminationReason: d.terminationReason ?? '',
          evacuationDate: dt(d.evacuationDate),
          depositRefundAmount: d.depositRefundAmount != null ? String(d.depositRefundAmount) : '',
          depositDeductionAmount: d.depositDeductionAmount != null ? String(d.depositDeductionAmount) : '',
          depositRefundDate: dt(d.depositRefundDate),
        })
      })
      .catch(() => toast.error('Kayıt yüklenemedi'))
      .finally(() => setLoading(false))
  }, [editId])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId || !form.landlordCariId || !form.tenantCariId || !form.startDate || !form.endDate || !form.monthlyRent) {
      return toast.error('Zorunlu alanları doldurun')
    }
    setSaving(true)
    const payload = {
      ...form,
      durationMonths: form.durationMonths ? Number(form.durationMonths) : null,
      monthlyRent: Number(form.monthlyRent),
      depositAmount: form.depositAmount ? Number(form.depositAmount) : null,
      paymentDay: form.paymentDay ? Number(form.paymentDay) : null,
      increaseRate: form.increaseRate ? Number(form.increaseRate) : null,
      accountId: form.accountId || null,
      assignedUserId: form.assignedUserId || null,
      increaseApplyDate: form.increaseApplyDate || null,
      notes: form.notes || null,
      terminationRequestDate: form.terminationRequestDate || null,
      terminationReason: form.terminationReason || null,
      evacuationDate: form.evacuationDate || null,
      depositRefundAmount: form.depositRefundAmount ? Number(form.depositRefundAmount) : null,
      depositDeductionAmount: form.depositDeductionAmount ? Number(form.depositDeductionAmount) : null,
      depositRefundDate: form.depositRefundDate || null,
    }
    const url = editId ? `/api/kira/kontratlar/${editId}` : '/api/kira/kontratlar'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then(async (d) => {
        if (d.error) throw new Error(d.error)
        const targetId = editId || d.id
        if (pdfFile && targetId) {
          if (pdfFile.type !== 'application/pdf') throw new Error('Sadece PDF yüklenebilir')
          const fd = new FormData()
          fd.append('file', pdfFile)
          fd.append('docType', pdfDocType)
          const up = await fetch(`/api/kira/kontratlar/${targetId}/documents`, { method: 'POST', body: fd }).then((x) => x.json())
          if (up.error) throw new Error(up.error)
        }
        toast.success(editId ? 'Güncellendi' : 'Sözleşme oluşturuldu')
        onSuccess()
      })
      .catch((err) => toast.error(err?.message || 'Kaydedilemedi'))
      .finally(() => setSaving(false))
  }

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={submit}>
      <h6 className="text-muted mb-2">Temel Bilgiler</h6>
      <Row className="g-2 mb-3">
        {contractNo ? <Col md={4}><Form.Label>Sözleşme No</Form.Label><Form.Control value={contractNo} readOnly /></Col> : null}
        <Col md={6}><Form.Label>Taşınmaz *</Form.Label><Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)}><option value="">Seçiniz</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Form.Select></Col>
        <Col md={3}>
          <Form.Label>Kiralayan (Malik) *</Form.Label>
          <div className="d-flex gap-1">
            <Form.Select value={form.landlordCariId} onChange={(e) => update('landlordCariId', e.target.value)}>
              <option value="">Seçiniz</option>
              {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Form.Select>
            {onOpenAddCari ? <Button type="button" size="sm" variant="outline-secondary" onClick={() => onOpenAddCari('landlord')}>+ Cari</Button> : null}
          </div>
        </Col>
        <Col md={3}>
          <Form.Label>Kiracı *</Form.Label>
          <div className="d-flex gap-1">
            <Form.Select value={form.tenantCariId} onChange={(e) => update('tenantCariId', e.target.value)}>
              <option value="">Seçiniz</option>
              {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Form.Select>
            {onOpenAddCari ? <Button type="button" size="sm" variant="outline-secondary" onClick={() => onOpenAddCari('tenant')}>+ Cari</Button> : null}
          </div>
        </Col>
        <Col md={2}><Form.Label>Sözleşme Türü</Form.Label><Form.Select value={form.contractType} onChange={(e) => update('contractType', e.target.value)}><option value="KONUT">Konut</option><option value="TICARI">Ticari</option><option value="DEPO">Depo</option><option value="DIGER">Diğer</option></Form.Select></Col>
        <Col md={2}><Form.Label>Başlangıç *</Form.Label><Form.Control type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} /></Col>
        <Col md={2}><Form.Label>Bitiş *</Form.Label><Form.Control type="date" value={form.endDate} onChange={(e) => update('endDate', e.target.value)} /></Col>
        <Col md={2}><Form.Label>Süre (Ay)</Form.Label><Form.Control type="number" value={form.durationMonths} onChange={(e) => update('durationMonths', e.target.value)} /></Col>
        <Col md={2}><Form.Check className="mt-4" label="Otomatik yenileme" checked={form.autoRenewal} onChange={(e) => update('autoRenewal', e.target.checked)} /></Col>
        <Col md={2}><Form.Label>Durum</Form.Label><Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>{Object.entries(STATUS_OPTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
      </Row>

      <h6 className="text-muted mb-2">PDF Sözleşme Ekleme</h6>
      <Row className="g-2 mb-3">
        <Col md={4}>
          <Form.Label>Belge Türü</Form.Label>
          <Form.Select value={pdfDocType} onChange={(e) => setPdfDocType(e.target.value)}>
            <option value="ANA_SOZLESME">Ana Sözleşme</option>
            <option value="EK_PROTOKOL">Ek Protokol</option>
            <option value="TAHLIYE_TUTANAGI">Tahliye Tutanağı</option>
            <option value="DEPOZITO_IADE">Depozito İade Belgesi</option>
            <option value="DIGER">Diğer</option>
          </Form.Select>
        </Col>
        <Col md={8}>
          <Form.Label>PDF Dosya</Form.Label>
          <Form.Control type="file" accept="application/pdf" onChange={(e) => setPdfFile((e.target as HTMLInputElement).files?.[0] || null)} />
          <Form.Text className="text-muted">Kaydet ile birlikte seçtiğiniz PDF sözleşmeye versiyonlu olarak eklenir.</Form.Text>
        </Col>
      </Row>

      <h6 className="text-muted mb-2">Kira Bilgileri</h6>
      <Row className="g-2 mb-3">
        <Col md={2}><Form.Label>Aylık Kira *</Form.Label><Form.Control type="number" step="0.01" value={form.monthlyRent} onChange={(e) => update('monthlyRent', e.target.value)} /></Col>
        <Col md={1}><Form.Label>Para Birimi</Form.Label><Form.Select value={form.currency} onChange={(e) => update('currency', e.target.value)}><option value="TRY">TRY</option><option value="EUR">EUR</option><option value="USD">USD</option></Form.Select></Col>
        <Col md={1}><Form.Check className="mt-4" label="KDV" checked={form.hasVat} onChange={(e) => update('hasVat', e.target.checked)} /></Col>
        <Col md={2}><Form.Label>Depozito</Form.Label><Form.Control type="number" step="0.01" value={form.depositAmount} onChange={(e) => update('depositAmount', e.target.value)} /></Col>
        <Col md={2}><Form.Label>Ödeme Günü</Form.Label><Form.Control type="number" min={1} max={31} value={form.paymentDay} onChange={(e) => update('paymentDay', e.target.value)} /></Col>
        <Col md={2}><Form.Label>Banka/Kasa</Form.Label><Form.Select value={form.accountId} onChange={(e) => update('accountId', e.target.value)}><option value="">Seçiniz</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></Col>
        <Col md={2}><Form.Label>Ödeme Şekli</Form.Label><Form.Select value={form.paymentMethod} onChange={(e) => update('paymentMethod', e.target.value)}><option value="HAVALE_EFT">Havale/EFT</option><option value="NAKIT">Nakit</option><option value="FAST">FAST</option><option value="POS">POS</option></Form.Select></Col>
      </Row>

      <h6 className="text-muted mb-2">Artış & Fesih</h6>
      <Row className="g-2 mb-3">
        <Col md={2}><Form.Label>Artış Türü</Form.Label><Form.Select value={form.increaseType} onChange={(e) => update('increaseType', e.target.value)}><option value="TUFE">TÜFE</option><option value="SABIT_PERCENT">Sabit %</option><option value="MANUAL">Manuel</option></Form.Select></Col>
        <Col md={2}><Form.Label>Artış Oranı</Form.Label><Form.Control type="number" step="0.01" value={form.increaseRate} onChange={(e) => update('increaseRate', e.target.value)} /></Col>
        <Col md={2}><Form.Label>Artış Uygulama Tarihi</Form.Label><Form.Control type="date" value={form.increaseApplyDate} onChange={(e) => update('increaseApplyDate', e.target.value)} /></Col>
        <Col md={3}><Form.Label>Fesih Talep Tarihi</Form.Label><Form.Control type="date" value={form.terminationRequestDate} onChange={(e) => update('terminationRequestDate', e.target.value)} /></Col>
        <Col md={3}><Form.Label>Tahliye Tarihi</Form.Label><Form.Control type="date" value={form.evacuationDate} onChange={(e) => update('evacuationDate', e.target.value)} /></Col>
        <Col md={4}><Form.Label>Depozito İade</Form.Label><Form.Control type="number" step="0.01" value={form.depositRefundAmount} onChange={(e) => update('depositRefundAmount', e.target.value)} /></Col>
        <Col md={4}><Form.Label>Depozito Kesinti</Form.Label><Form.Control type="number" step="0.01" value={form.depositDeductionAmount} onChange={(e) => update('depositDeductionAmount', e.target.value)} /></Col>
        <Col md={4}><Form.Label>İade Tarihi</Form.Label><Form.Control type="date" value={form.depositRefundDate} onChange={(e) => update('depositRefundDate', e.target.value)} /></Col>
        <Col md={6}><Form.Label>Sorumlu Personel</Form.Label><Form.Select value={form.assignedUserId} onChange={(e) => update('assignedUserId', e.target.value)}><option value="">Seçiniz</option>{users.map((u) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}</Form.Select></Col>
        <Col md={12}><Form.Label>Açıklama</Form.Label><Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Col>
        <Col md={12}><Form.Label>Fesih Sebebi</Form.Label><Form.Control as="textarea" rows={2} value={form.terminationReason} onChange={(e) => update('terminationReason', e.target.value)} /></Col>
      </Row>

      <div className="d-flex justify-content-end gap-2">
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
