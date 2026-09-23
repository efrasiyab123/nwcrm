'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../../finans/components/AddCariModal'

type EmsalRow = { address: string; sqm: string; totalPrice: string; unitPrice: string; note: string }

type Props = {
  properties: { id: string; title: string }[]
  caris: { id: string; name: string }[]
  customers: { id: string; adSoyad: string | null; firmaAdi: string | null }[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
  onCariRefetch?: () => void
}

export default function OzelValuationForm({ properties, caris, customers, users, editId, onSuccess, onCancel, onCariRefetch }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [pdfFile, setPdfFile] = useState<File | null>(null)
  const [emsalRows, setEmsalRows] = useState<EmsalRow[]>([{ address: '', sqm: '', totalPrice: '', unitPrice: '', note: '' }])
  const [showAddCari, setShowAddCari] = useState(false)
  const [form, setForm] = useState({
    propertyId: '',
    requestedByType: 'CARI' as 'CARI' | 'CUSTOMER' | 'MALIK',
    cashCariId: '',
    customerId: '',
    malikAdi: '',
    requestDate: '',
    channel: 'yuz_yuze',
    purpose: 'satis_fiyat',
    priority: 'normal',
    deadline: '',
    notes: '',
    assignedUserId: '',
    status: 'DRAFT',
    paymentStatus: 'PAYMENT_PENDING',
    checklistTapu: false,
    checklistFotograf: false,
    checklistKonum: false,
    checklistEmsal: false,
    region: '',
    avgUnitPrice: '',
    locationScore: '',
    buildingAgeScore: '',
    transportScore: '',
    riskScore: '',
    totalScore: '',
    suggestedSaleMin: '',
    suggestedSaleMax: '',
    valuationAmount: '',
    valuationCurrency: 'TRY',
    valuationReason: '',
    preparedBy: '',
    approvedBy: '',
    serviceFee: '',
    vatRate: '18',
    vatIncluded: true,
    totalFee: '',
    invoiceRequired: false,
    paymentMethod: '',
  })

  const update = (key: string, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))
  const customerLabel = (c: { adSoyad: string | null; firmaAdi: string | null }) => [c.firmaAdi, c.adSoyad].filter(Boolean).join(' / ') || '—'

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        requestedByType: 'CARI',
        cashCariId: '',
        customerId: '',
        malikAdi: '',
        requestDate: new Date().toISOString().slice(0, 10),
        channel: 'yuz_yuze',
        purpose: 'satis_fiyat',
        priority: 'normal',
        deadline: '',
        notes: '',
        assignedUserId: '',
        status: 'DRAFT',
        paymentStatus: 'PAYMENT_PENDING',
        checklistTapu: false,
        checklistFotograf: false,
        checklistKonum: false,
        checklistEmsal: false,
        region: '',
        avgUnitPrice: '',
        locationScore: '',
        buildingAgeScore: '',
        transportScore: '',
        riskScore: '',
        totalScore: '',
        suggestedSaleMin: '',
        suggestedSaleMax: '',
        valuationAmount: '',
        valuationCurrency: 'TRY',
        valuationReason: '',
        preparedBy: '',
        approvedBy: '',
        serviceFee: '',
        vatRate: '18',
        vatIncluded: true,
        totalFee: '',
        invoiceRequired: false,
        paymentMethod: '',
      })
      setEmsalRows([{ address: '', sqm: '', totalPrice: '', unitPrice: '', note: '' }])
      setPdfFile(null)
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/ekspertiz/private-valuations/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          requestedByType: (d.requestedByType === 'CUSTOMER' || d.requestedByType === 'MALIK' ? d.requestedByType : 'CARI') as 'CARI' | 'CUSTOMER' | 'MALIK',
          cashCariId: d.cashCariId ?? '',
          customerId: d.customerId ?? '',
          malikAdi: d.malikAdi ?? '',
          requestDate: d.requestDate ? new Date(d.requestDate).toISOString().slice(0, 10) : '',
          channel: d.channel ?? 'yuz_yuze',
          purpose: d.purpose ?? 'satis_fiyat',
          priority: d.priority ?? 'normal',
          deadline: d.deadline ? new Date(d.deadline).toISOString().slice(0, 10) : '',
          notes: d.notes ?? '',
          assignedUserId: d.assignedUserId ?? '',
          status: d.status ?? 'DRAFT',
          paymentStatus: d.paymentStatus ?? 'PAYMENT_PENDING',
          checklistTapu: !!d.checklistTapu,
          checklistFotograf: !!d.checklistFotograf,
          checklistKonum: !!d.checklistKonum,
          checklistEmsal: !!d.checklistEmsal,
          region: d.region ?? '',
          avgUnitPrice: d.avgUnitPrice != null ? String(d.avgUnitPrice) : '',
          locationScore: d.locationScore != null ? String(d.locationScore) : '',
          buildingAgeScore: d.buildingAgeScore != null ? String(d.buildingAgeScore) : '',
          transportScore: d.transportScore != null ? String(d.transportScore) : '',
          riskScore: d.riskScore != null ? String(d.riskScore) : '',
          totalScore: d.totalScore != null ? String(d.totalScore) : '',
          suggestedSaleMin: d.suggestedSaleMin != null ? String(d.suggestedSaleMin) : '',
          suggestedSaleMax: d.suggestedSaleMax != null ? String(d.suggestedSaleMax) : '',
          valuationAmount: d.valuationAmount != null ? String(d.valuationAmount) : '',
          valuationCurrency: d.valuationCurrency ?? 'TRY',
          valuationReason: d.valuationReason ?? '',
          preparedBy: d.preparedBy ?? '',
          approvedBy: d.approvedBy ?? '',
          serviceFee: d.serviceFee != null ? String(d.serviceFee) : '',
          vatRate: d.vatRate != null ? String(d.vatRate) : '18',
          vatIncluded: !!d.vatIncluded,
          totalFee: d.totalFee != null ? String(d.totalFee) : '',
          invoiceRequired: !!d.invoiceRequired,
          paymentMethod: d.paymentMethod ?? '',
        })
        const emsal = (d.emsalList as EmsalRow[]) || []
        setEmsalRows(emsal.length ? emsal.map((e: EmsalRow) => ({ address: e.address ?? '', sqm: String(e.sqm ?? ''), totalPrice: String(e.totalPrice ?? ''), unitPrice: String(e.unitPrice ?? ''), note: e.note ?? '' })) : [{ address: '', sqm: '', totalPrice: '', unitPrice: '', note: '' }])
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [editId])

  const addEmsal = () => setEmsalRows((p) => [...p, { address: '', sqm: '', totalPrice: '', unitPrice: '', note: '' }])
  const removeEmsal = (i: number) => setEmsalRows((p) => p.filter((_, j) => j !== i))
  const updateEmsal = (i: number, key: keyof EmsalRow, value: string) => {
    setEmsalRows((p) => p.map((row, j) => (j === i ? { ...row, [key]: value } : row)))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId || !form.requestDate) {
      toast.warning('Taşınmaz ve talep tarihi zorunludur.')
      return
    }
    if (form.requestedByType === 'CARI' && !form.cashCariId) {
      toast.warning('Cari seçiniz veya Ekle ile yeni cari ekleyin.')
      return
    }
    if (form.requestedByType === 'CUSTOMER' && !form.customerId) {
      toast.warning('Müşteri seçiniz.')
      return
    }
    if (form.requestedByType === 'MALIK' && !form.customerId && !form.malikAdi?.trim()) {
      toast.warning('Malik seçiniz veya malik adı yazınız.')
      return
    }
    setSaving(true)
    const emsalList = emsalRows
      .filter((r) => r.address.trim() || Number(r.unitPrice) || Number(r.totalPrice))
      .map((r) => ({ address: r.address, sqm: Number(r.sqm) || 0, totalPrice: Number(r.totalPrice) || 0, unitPrice: Number(r.unitPrice) || 0, note: r.note }))
    const payload = {
      ...form,
      requestedByType: form.requestedByType,
      cashCariId: form.requestedByType === 'CARI' ? form.cashCariId || undefined : undefined,
      customerId: (form.requestedByType === 'CUSTOMER' || form.requestedByType === 'MALIK') ? form.customerId || undefined : undefined,
      malikAdi: form.requestedByType === 'MALIK' && form.malikAdi?.trim() ? form.malikAdi.trim() : undefined,
      deadline: form.deadline || undefined,
      notes: form.notes || undefined,
      assignedUserId: form.assignedUserId || undefined,
      region: form.region || undefined,
      emsalList: emsalList.length ? emsalList : undefined,
      avgUnitPrice: form.avgUnitPrice ? Number(form.avgUnitPrice) : undefined,
      locationScore: form.locationScore ? Number(form.locationScore) : undefined,
      buildingAgeScore: form.buildingAgeScore ? Number(form.buildingAgeScore) : undefined,
      transportScore: form.transportScore ? Number(form.transportScore) : undefined,
      riskScore: form.riskScore ? Number(form.riskScore) : undefined,
      totalScore: form.totalScore ? Number(form.totalScore) : undefined,
      suggestedSaleMin: form.suggestedSaleMin ? Number(form.suggestedSaleMin) : undefined,
      suggestedSaleMax: form.suggestedSaleMax ? Number(form.suggestedSaleMax) : undefined,
      valuationAmount: form.valuationAmount ? Number(form.valuationAmount) : undefined,
      valuationReason: form.valuationReason || undefined,
      preparedBy: form.preparedBy || undefined,
      approvedBy: form.approvedBy || undefined,
      serviceFee: form.serviceFee ? Number(form.serviceFee) : undefined,
      vatRate: form.vatRate ? Number(form.vatRate) : undefined,
      totalFee: form.totalFee ? Number(form.totalFee) : undefined,
      paymentMethod: form.paymentMethod || undefined,
    }
    const url = editId ? `/api/ekspertiz/private-valuations/${editId}` : '/api/ekspertiz/private-valuations'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then(async (d) => {
        if (d.error) throw new Error(d.error)
        const reqId = d.id ?? editId
        if (pdfFile && reqId) {
          if (pdfFile.type !== 'application/pdf') { toast.warning('Sadece PDF.'); onSuccess(); return }
          if (pdfFile.size > 20 * 1024 * 1024) { toast.warning('PDF max 20MB.'); onSuccess(); return }
          const fd = new FormData()
          fd.append('file', pdfFile)
          fd.append('pdf', pdfFile)
          const up = await fetch(`/api/ekspertiz/private-valuations/${reqId}/documents`, { method: 'POST', body: fd })
          const upJson = await up.json()
          if (upJson.error) throw new Error(upJson.error)
          toast.success(editId ? 'Güncellendi, PDF yüklendi.' : 'Talep oluşturuldu, PDF yüklendi.')
        } else toast.success(editId ? 'Güncellendi.' : 'Talep oluşturuldu.')
        onSuccess()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <h6 className="text-muted border-bottom pb-1 mb-2">Temel bilgiler</h6>
      <Row className="g-2">
        <Col md={6}><Form.Group className="mb-2"><Form.Label>Taşınmaz</Form.Label><Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)} required><option value="">Seçiniz</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Form.Select></Form.Group></Col>
        <Col md={6}><Form.Group className="mb-2"><Form.Label>Talep eden türü</Form.Label><Form.Select value={form.requestedByType} onChange={(e) => { const v = e.target.value as 'CARI' | 'CUSTOMER' | 'MALIK'; update('requestedByType', v); if (v !== 'CARI') update('cashCariId', ''); if (v !== 'CUSTOMER' && v !== 'MALIK') { update('customerId', ''); update('malikAdi', ''); } }}><option value="CARI">Cari</option><option value="CUSTOMER">Müşteri</option><option value="MALIK">Malik</option></Form.Select></Form.Group></Col>
        {form.requestedByType === 'CARI' && (
          <Col md={6}><Form.Group className="mb-2"><Form.Label>Talep eden (cari)</Form.Label><div className="d-flex gap-1"><Form.Select value={form.cashCariId} onChange={(e) => update('cashCariId', e.target.value)} required><option value="">Seçiniz</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select><Button type="button" variant="outline-primary" size="sm" onClick={() => setShowAddCari(true)}>Ekle</Button></div></Form.Group></Col>
        )}
        {form.requestedByType === 'CUSTOMER' && (
          <Col md={6}><Form.Group className="mb-2"><Form.Label>Talep eden (müşteri)</Form.Label><Form.Select value={form.customerId} onChange={(e) => update('customerId', e.target.value)} required><option value="">Seçiniz</option>{customers.map((c) => <option key={c.id} value={c.id}>{customerLabel(c)}</option>)}</Form.Select></Form.Group></Col>
        )}
        {form.requestedByType === 'MALIK' && (
          <>
            <Col md={4}><Form.Group className="mb-2"><Form.Label>Malik (listeden)</Form.Label><Form.Select value={form.customerId} onChange={(e) => update('customerId', e.target.value)}><option value="">Seçiniz</option>{customers.map((c) => <option key={c.id} value={c.id}>{customerLabel(c)}</option>)}</Form.Select></Form.Group></Col>
            <Col md={4}><Form.Group className="mb-2"><Form.Label>Malik adı (serbest metin)</Form.Label><Form.Control type="text" placeholder="Listede yoksa yazın" value={form.malikAdi} onChange={(e) => update('malikAdi', e.target.value)} /></Form.Group></Col>
          </>
        )}
        <Col md={3}><Form.Group className="mb-2"><Form.Label>Talep tarihi</Form.Label><Form.Control type="date" value={form.requestDate} onChange={(e) => update('requestDate', e.target.value)} required /></Form.Group></Col>
        <Col md={3}><Form.Group className="mb-2"><Form.Label>Kanal</Form.Label><Form.Select value={form.channel} onChange={(e) => update('channel', e.target.value)}><option value="telefon">Telefon</option><option value="whatsapp">WhatsApp</option><option value="yuz_yuze">Yüz yüze</option><option value="web">Web</option></Form.Select></Form.Group></Col>
        <Col md={3}><Form.Group className="mb-2"><Form.Label>Amaç</Form.Label><Form.Select value={form.purpose} onChange={(e) => update('purpose', e.target.value)}><option value="satis_fiyat">Satış fiyat</option><option value="yatirim">Yatırım analizi</option><option value="kredi_on">Kredi ön değerlendirme</option><option value="ortaklik_devir">Ortaklık/devir</option><option value="diger">Diğer</option></Form.Select></Form.Group></Col>
        <Col md={3}><Form.Group className="mb-2"><Form.Label>Öncelik</Form.Label><Form.Select value={form.priority} onChange={(e) => update('priority', e.target.value)}><option value="normal">Normal</option><option value="acil">Acil</option></Form.Select></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Son teslim tarihi</Form.Label><Form.Control type="date" value={form.deadline} onChange={(e) => update('deadline', e.target.value)} /></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Durum</Form.Label><Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}><option value="DRAFT">Taslak</option><option value="REQUESTED">Talep alındı</option><option value="ASSIGNED">Sorumlu atandı</option><option value="IN_PROGRESS">Süreçte</option><option value="WAITING_INFO">Bilgi bekleniyor</option><option value="COMPLETED">Tamamlandı</option><option value="REPORT_READY">Rapor hazır</option><option value="DELIVERED">Teslim edildi</option><option value="CANCELLED">İptal</option></Form.Select></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Ödeme durumu</Form.Label><Form.Select value={form.paymentStatus} onChange={(e) => update('paymentStatus', e.target.value)}><option value="PAYMENT_NOT_REQUIRED">Ücret yok</option><option value="PAYMENT_PENDING">Beklemede</option><option value="INVOICED">Faturalandı</option><option value="PAID">Ödendi</option></Form.Select></Form.Group></Col>
        <Col xs={12}><Form.Group className="mb-2"><Form.Label>Notlar</Form.Label><Form.Control as="textarea" rows={1} value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Form.Group></Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Sorumlu ve kontrol</h6>
      <Row className="g-2">
        <Col md={6}><Form.Group className="mb-2"><Form.Label>Sorumlu personel</Form.Label><Form.Select value={form.assignedUserId} onChange={(e) => update('assignedUserId', e.target.value)}><option value="">Seçiniz</option>{users.map((u) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}</Form.Select></Form.Group></Col>
        <Col md={6} className="d-flex align-items-end gap-3 flex-wrap">
          <Form.Check type="checkbox" label="Tapu alındı" checked={form.checklistTapu} onChange={(e) => update('checklistTapu', e.target.checked)} />
          <Form.Check type="checkbox" label="Fotoğraflar tamam" checked={form.checklistFotograf} onChange={(e) => update('checklistFotograf', e.target.checked)} />
          <Form.Check type="checkbox" label="Konum doğrulandı" checked={form.checklistKonum} onChange={(e) => update('checklistKonum', e.target.checked)} />
          <Form.Check type="checkbox" label="Emsal araştırması" checked={form.checklistEmsal} onChange={(e) => update('checklistEmsal', e.target.checked)} />
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Bölge ve emsal</h6>
      <Row className="g-2">
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Bölge / mahalle</Form.Label><Form.Control type="text" value={form.region} onChange={(e) => update('region', e.target.value)} /></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Ortalama m² birim fiyat</Form.Label><Form.Control type="number" step="0.01" value={form.avgUnitPrice} onChange={(e) => update('avgUnitPrice', e.target.value)} /></Form.Group></Col>
      </Row>
      <Form.Label className="small">Emsal listesi</Form.Label>
      {emsalRows.map((row, i) => (
        <Row key={i} className="g-1 mb-1 align-items-center">
          <Col md={3}><Form.Control size="sm" placeholder="Adres/link" value={row.address} onChange={(e) => updateEmsal(i, 'address', e.target.value)} /></Col>
          <Col md={1}><Form.Control size="sm" type="number" placeholder="m²" value={row.sqm} onChange={(e) => updateEmsal(i, 'sqm', e.target.value)} /></Col>
          <Col md={2}><Form.Control size="sm" type="number" placeholder="Toplam fiyat" value={row.totalPrice} onChange={(e) => updateEmsal(i, 'totalPrice', e.target.value)} /></Col>
          <Col md={2}><Form.Control size="sm" type="number" placeholder="m² fiyat" value={row.unitPrice} onChange={(e) => updateEmsal(i, 'unitPrice', e.target.value)} /></Col>
          <Col md={2}><Form.Control size="sm" placeholder="Not" value={row.note} onChange={(e) => updateEmsal(i, 'note', e.target.value)} /></Col>
          <Col md={1}><Button type="button" size="sm" variant="outline-danger" onClick={() => removeEmsal(i)}>Sil</Button></Col>
        </Row>
      ))}
      <Button type="button" size="sm" variant="outline-secondary" className="mb-2" onClick={addEmsal}>+ Emsal ekle</Button>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Skor (0–100)</h6>
      <Row className="g-2">
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Konum</Form.Label><Form.Control type="number" min={0} max={100} value={form.locationScore} onChange={(e) => update('locationScore', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Bina yaşı</Form.Label><Form.Control type="number" min={0} max={100} value={form.buildingAgeScore} onChange={(e) => update('buildingAgeScore', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Ulaşım</Form.Label><Form.Control type="number" min={0} max={100} value={form.transportScore} onChange={(e) => update('transportScore', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Risk</Form.Label><Form.Control type="number" min={0} max={100} value={form.riskScore} onChange={(e) => update('riskScore', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Toplam skor</Form.Label><Form.Control type="number" min={0} max={100} value={form.totalScore} onChange={(e) => update('totalScore', e.target.value)} /></Form.Group></Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Sonuç değerleri</h6>
      <Row className="g-2">
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Satış min</Form.Label><Form.Control type="number" step="0.01" value={form.suggestedSaleMin} onChange={(e) => update('suggestedSaleMin', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Satış max</Form.Label><Form.Control type="number" step="0.01" value={form.suggestedSaleMax} onChange={(e) => update('suggestedSaleMax', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Nihai değer</Form.Label><Form.Control type="number" step="0.01" value={form.valuationAmount} onChange={(e) => update('valuationAmount', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Para birimi</Form.Label><Form.Select value={form.valuationCurrency} onChange={(e) => update('valuationCurrency', e.target.value)}><option value="TRY">TRY</option><option value="USD">USD</option><option value="EUR">EUR</option></Form.Select></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Gerekçe / açıklama</Form.Label><Form.Control as="textarea" rows={1} value={form.valuationReason} onChange={(e) => update('valuationReason', e.target.value)} /></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Hazırlayan</Form.Label><Form.Control type="text" value={form.preparedBy} onChange={(e) => update('preparedBy', e.target.value)} /></Form.Group></Col>
        <Col md={4}><Form.Group className="mb-2"><Form.Label>Onaylayan</Form.Label><Form.Control type="text" value={form.approvedBy} onChange={(e) => update('approvedBy', e.target.value)} /></Form.Group></Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Ücret / faturalama</h6>
      <Row className="g-2">
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Hizmet bedeli</Form.Label><Form.Control type="number" step="0.01" value={form.serviceFee} onChange={(e) => update('serviceFee', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>KDV %</Form.Label><Form.Control type="number" step="0.01" value={form.vatRate} onChange={(e) => update('vatRate', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>KDV dahil</Form.Label><Form.Check type="checkbox" checked={form.vatIncluded} onChange={(e) => update('vatIncluded', e.target.checked)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Toplam ücret</Form.Label><Form.Control type="number" step="0.01" value={form.totalFee} onChange={(e) => update('totalFee', e.target.value)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Fatura kesilecek</Form.Label><Form.Check type="checkbox" checked={form.invoiceRequired} onChange={(e) => update('invoiceRequired', e.target.checked)} /></Form.Group></Col>
        <Col md={2}><Form.Group className="mb-2"><Form.Label>Tahsilat yöntemi</Form.Label><Form.Select value={form.paymentMethod} onChange={(e) => update('paymentMethod', e.target.value)}><option value="">—</option><option value="nakit">Nakit</option><option value="havale">Havale</option></Form.Select></Form.Group></Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Rapor PDF</h6>
      <Row className="g-2">
        <Col xs={12}>
          <Form.Control type="file" accept="application/pdf" onChange={(e) => setPdfFile((e.target as HTMLInputElement).files?.[0] ?? null)} />
          {pdfFile && <Form.Text className="text-muted">Seçili: {pdfFile.name} ({(pdfFile.size / 1024).toFixed(1)} KB)</Form.Text>}
        </Col>
      </Row>

      <div className="d-flex justify-content-end gap-2 mt-4">
        <Button variant="secondary" onClick={onCancel}>İptal</Button>
        <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>

      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={(created) => {
          if (created) update('cashCariId', created.id)
          onCariRefetch?.()
          setShowAddCari(false)
        }}
      />
    </Form>
  )
}
