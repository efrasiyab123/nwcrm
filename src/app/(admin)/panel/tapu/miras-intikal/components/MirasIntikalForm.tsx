'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button, Tab, Nav, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Taslak' },
  { value: 'VERASET_PENDING', label: 'Veraset Bekleniyor' },
  { value: 'TAX_DECLARED', label: 'Vergi Beyanı Yapıldı' },
  { value: 'TAX_PAID', label: 'Vergi Ödendi' },
  { value: 'TAPU_PENDING', label: 'Tapu İşlemi Bekleniyor' },
  { value: 'COMPLETED', label: 'Tamamlandı' },
  { value: 'CANCELLED', label: 'İptal' },
]

const INTIKAL_TURU_OPTIONS = [
  { value: 'YASAL_MIRAS', label: 'Yasal miras' },
  { value: 'VASIYET', label: 'Vasiyet' },
  { value: 'MAHKEME_KARARI', label: 'Mahkeme kararı' },
]

const YAKINLIK_OPTIONS = [
  { value: 'es', label: 'Eş' },
  { value: 'cocuk', label: 'Çocuk' },
  { value: 'anne', label: 'Anne' },
  { value: 'baba', label: 'Baba' },
  { value: 'kardes', label: 'Kardeş' },
  { value: 'diger', label: 'Diğer' },
]

const ADLIYE_DURUM_OPTIONS = [
  { value: 'bekliyor', label: 'Bekliyor' },
  { value: 'cikti', label: 'Çıktı' },
]

const DEGERLEME_KAYNAGI_OPTIONS = [
  { value: 'BELEDIYE', label: 'Belediye' },
  { value: 'OZEL', label: 'Özel' },
  { value: 'BANKA', label: 'Banka' },
]

const MASRAF_KALEM_OPTIONS = [
  { value: 'NOTER', label: 'Noter masrafı' },
  { value: 'TAPU_HARCI', label: 'Tapu harcı' },
  { value: 'BELEDIYE_HARCI', label: 'Belediye harcı' },
  { value: 'VERGI', label: 'Vergi ödemeleri' },
  { value: 'DIGER', label: 'Diğer masraflar' },
]

type HeirRow = { id: string; cashCariId: string; mirasPayi: string; tckn: string; yakinlikDerecesi: string; vekilVar: boolean; vekilCariId: string }
type ExpenseRow = { id: string; kalemTipi: string; tutar: string; odemeTarihi: string; accountId: string; currency: string }

type Props = {
  properties: { id: string; title: string }[]
  caris: { id: string; name: string; phone?: string; vknTckn?: string }[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  accounts: { id: string; name: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
  onOpenAddCari?: () => void
  newCariIdForForm?: string | null
  onConsumeNewCari?: () => void
  onOpenAddCariForHeir?: (heirId: string) => void
  newCariIdForHeir?: string | null
  newCariIdForHeirRowId?: string | null
  onConsumeNewCariForHeir?: () => void
}

const emptyHeir = (): HeirRow => ({ id: crypto.randomUUID(), cashCariId: '', mirasPayi: '', tckn: '', yakinlikDerecesi: 'diger', vekilVar: false, vekilCariId: '' })
const emptyExpense = (): ExpenseRow => ({ id: crypto.randomUUID(), kalemTipi: 'NOTER', tutar: '', odemeTarihi: '', accountId: '', currency: 'TRY' })

export default function MirasIntikalForm({
  properties,
  caris,
  users,
  accounts,
  editId,
  onSuccess,
  onCancel,
  onOpenAddCari,
  newCariIdForForm,
  onConsumeNewCari,
  onOpenAddCariForHeir,
  newCariIdForHeir,
  newCariIdForHeirRowId,
  onConsumeNewCariForHeir,
}: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [activeTab, setActiveTab] = useState('genel')

  const [form, setForm] = useState({
    propertyId: '',
    deceasedCariId: '',
    deathDate: new Date().toISOString().slice(0, 10),
    olumYeri: '',
    intikalTuru: '',
    assignedUserId: '',
    processStartDate: '',
    notes: '',
    status: 'DRAFT',
    adliyeBasvuruTarihi: '',
    adliyeDosyaNo: '',
    adliyeMahkeme: '',
    adliyeKararTarihi: '',
    adliyeSonucTarihi: '',
    adliyeDurum: '',
    vergiDairesi: '',
    vergiBeyanTarihi: '',
    vergiBeyanYili: '',
    vergiMatrah: '',
    vergiTahakkuk: '',
    vergiTaksitSayisi: '',
    vergiIlkTaksitTarihi: '',
    vergiOdemeDurumu: '',
    rayicBedel: '',
    ekspertizDegeri: '',
    degerlemeKaynagi: '',
    belediyeBeyanTarihi: '',
    belediyeYeniMalikBildirimi: '',
    belediyeHarc: '',
    tapuBasvuruTarihi: '',
    tapuRandevuTarihi: '',
    tapuMudurluk: '',
    tapuTamamlanmaTarihi: '',
    tapuYeniMalikKaydi: '',
  })

  const [intikalDosyaNo, setIntikalDosyaNo] = useState<string | null>(null)
  const [heirs, setHeirs] = useState<HeirRow[]>([emptyHeir()])
  const [expenses, setExpenses] = useState<ExpenseRow[]>([emptyExpense()])

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const deceasedCari = caris.find((c) => c.id === form.deceasedCariId)
  const tcknVknFromCari = deceasedCari?.vknTckn ?? ''

  useEffect(() => {
    if (newCariIdForForm && onConsumeNewCari) {
      setForm((f) => ({ ...f, deceasedCariId: newCariIdForForm }))
      onConsumeNewCari()
    }
  }, [newCariIdForForm, onConsumeNewCari])

  useEffect(() => {
    if (newCariIdForHeir && newCariIdForHeirRowId && onConsumeNewCariForHeir) {
      setHeirs((h) => h.map((x) => (x.id === newCariIdForHeirRowId ? { ...x, cashCariId: newCariIdForHeir } : x)))
      onConsumeNewCariForHeir()
    }
  }, [newCariIdForHeir, newCariIdForHeirRowId, onConsumeNewCariForHeir])

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        deceasedCariId: '',
        deathDate: new Date().toISOString().slice(0, 10),
        olumYeri: '',
        intikalTuru: '',
        assignedUserId: '',
        processStartDate: '',
        notes: '',
        status: 'DRAFT',
        adliyeBasvuruTarihi: '',
        adliyeDosyaNo: '',
        adliyeMahkeme: '',
        adliyeKararTarihi: '',
        adliyeSonucTarihi: '',
        adliyeDurum: '',
        vergiDairesi: '',
        vergiBeyanTarihi: '',
        vergiBeyanYili: '',
        vergiMatrah: '',
        vergiTahakkuk: '',
        vergiTaksitSayisi: '',
        vergiIlkTaksitTarihi: '',
        vergiOdemeDurumu: '',
        rayicBedel: '',
        ekspertizDegeri: '',
        degerlemeKaynagi: '',
        belediyeBeyanTarihi: '',
        belediyeYeniMalikBildirimi: '',
        belediyeHarc: '',
        tapuBasvuruTarihi: '',
        tapuRandevuTarihi: '',
        tapuMudurluk: '',
        tapuTamamlanmaTarihi: '',
        tapuYeniMalikKaydi: '',
      })
      setIntikalDosyaNo(null)
      setHeirs([emptyHeir()])
      setExpenses([emptyExpense()])
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/tapu/miras-intikal/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        const r = d as Record<string, unknown>
        const toDate = (x: unknown) => (x ? new Date(String(x)).toISOString().slice(0, 10) : '')
        setIntikalDosyaNo((r.intikalDosyaNo as string) ?? null)
        setForm({
          propertyId: (r.propertyId as string) ?? '',
          deceasedCariId: (r.deceasedCariId as string) ?? '',
          deathDate: toDate(r.deathDate) || new Date().toISOString().slice(0, 10),
          olumYeri: (r.olumYeri as string) ?? '',
          intikalTuru: (r.intikalTuru as string) ?? '',
          assignedUserId: (r.assignedUserId as string) ?? '',
          processStartDate: toDate(r.processStartDate),
          notes: (r.notes as string) ?? '',
          status: (r.status as string) ?? 'DRAFT',
          adliyeBasvuruTarihi: toDate(r.adliyeBasvuruTarihi),
          adliyeDosyaNo: (r.adliyeDosyaNo as string) ?? '',
          adliyeMahkeme: (r.adliyeMahkeme as string) ?? '',
          adliyeKararTarihi: toDate(r.adliyeKararTarihi),
          adliyeSonucTarihi: toDate(r.adliyeSonucTarihi),
          adliyeDurum: (r.adliyeDurum as string) ?? '',
          vergiDairesi: (r.vergiDairesi as string) ?? '',
          vergiBeyanTarihi: toDate(r.vergiBeyanTarihi),
          vergiBeyanYili: r.vergiBeyanYili != null ? String(r.vergiBeyanYili) : '',
          vergiMatrah: r.vergiMatrah != null ? String(r.vergiMatrah) : '',
          vergiTahakkuk: r.vergiTahakkuk != null ? String(r.vergiTahakkuk) : '',
          vergiTaksitSayisi: r.vergiTaksitSayisi != null ? String(r.vergiTaksitSayisi) : '',
          vergiIlkTaksitTarihi: toDate(r.vergiIlkTaksitTarihi),
          vergiOdemeDurumu: (r.vergiOdemeDurumu as string) ?? '',
          rayicBedel: r.rayicBedel != null ? String(r.rayicBedel) : '',
          ekspertizDegeri: r.ekspertizDegeri != null ? String(r.ekspertizDegeri) : '',
          degerlemeKaynagi: (r.degerlemeKaynagi as string) ?? '',
          belediyeBeyanTarihi: toDate(r.belediyeBeyanTarihi),
          belediyeYeniMalikBildirimi: (r.belediyeYeniMalikBildirimi as string) ?? '',
          belediyeHarc: r.belediyeHarc != null ? String(r.belediyeHarc) : '',
          tapuBasvuruTarihi: toDate(r.tapuBasvuruTarihi),
          tapuRandevuTarihi: toDate(r.tapuRandevuTarihi),
          tapuMudurluk: (r.tapuMudurluk as string) ?? '',
          tapuTamamlanmaTarihi: toDate(r.tapuTamamlanmaTarihi),
          tapuYeniMalikKaydi: (r.tapuYeniMalikKaydi as string) ?? '',
        })
        const heirList = (r.heirs as { cashCariId: string; mirasPayi: number; tckn: string | null; yakinlikDerecesi: string | null; vekilCariId: string | null }[]) ?? []
        setHeirs(
          heirList.length
            ? heirList.map((h) => ({
                id: crypto.randomUUID(),
                cashCariId: h.cashCariId ?? '',
                mirasPayi: String(h.mirasPayi ?? ''),
                tckn: (h.tckn as string) ?? '',
                yakinlikDerecesi: (h.yakinlikDerecesi as string) ?? 'diger',
                vekilVar: !!h.vekilCariId,
                vekilCariId: (h.vekilCariId as string) ?? '',
              }))
            : [emptyHeir()]
        )
        const expList = (r.expenses as { kalemTipi: string; tutar: number; odemeTarihi: string | null; accountId: string | null; currency: string }[]) ?? []
        setExpenses(expList.length ? expList.map((e) => ({ id: crypto.randomUUID(), kalemTipi: e.kalemTipi || 'NOTER', tutar: String(e.tutar), odemeTarihi: e.odemeTarihi ? new Date(e.odemeTarihi).toISOString().slice(0, 10) : '', accountId: (e.accountId as string) ?? '', currency: (e.currency as string) || 'TRY' })) : [emptyExpense()])
      })
      .catch(() => toast.error('Kayıt yüklenemedi'))
      .finally(() => setLoading(false))
  }, [editId])

  const totalMirasPayi = heirs.reduce((s, h) => s + (parseFloat(h.mirasPayi) || 0), 0)
  const mirasPayiUyari = heirs.some((h) => h.cashCariId && (parseFloat(h.mirasPayi) || 0) > 0) && Math.abs(totalMirasPayi - 100) > 0.01

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId) { toast.error('Taşınmaz seçiniz'); setActiveTab('genel'); return }
    if (!form.deceasedCariId) { toast.error('Vefat eden malik (cari) seçiniz'); setActiveTab('genel'); return }
    if (!form.deathDate) { toast.error('Ölüm tarihi giriniz'); setActiveTab('genel'); return }
    if (mirasPayiUyari) { toast.warning('Miras payı toplamı %100 olmalıdır'); setActiveTab('heirs'); return }
    const matrah = parseFloat(form.vergiMatrah)
    if (form.vergiBeyanTarihi && form.vergiMatrah !== '' && (Number.isNaN(matrah) || matrah < 0)) { toast.warning('Vergi matrahı 0 veya pozitif olmalıdır'); setActiveTab('vergi'); return }

    setSaving(true)
    const payload = {
      ...form,
      deathDate: form.deathDate || null,
      processStartDate: form.processStartDate || null,
      adliyeBasvuruTarihi: form.adliyeBasvuruTarihi || null,
      adliyeKararTarihi: form.adliyeKararTarihi || null,
      adliyeSonucTarihi: form.adliyeSonucTarihi || null,
      vergiBeyanTarihi: form.vergiBeyanTarihi || null,
      vergiBeyanYili: form.vergiBeyanYili ? Number(form.vergiBeyanYili) : null,
      vergiMatrah: form.vergiMatrah ? Number(form.vergiMatrah) : null,
      vergiTahakkuk: form.vergiTahakkuk ? Number(form.vergiTahakkuk) : null,
      vergiTaksitSayisi: form.vergiTaksitSayisi ? Number(form.vergiTaksitSayisi) : null,
      vergiIlkTaksitTarihi: form.vergiIlkTaksitTarihi || null,
      rayicBedel: form.rayicBedel ? Number(form.rayicBedel) : null,
      ekspertizDegeri: form.ekspertizDegeri ? Number(form.ekspertizDegeri) : null,
      belediyeHarc: form.belediyeHarc ? Number(form.belediyeHarc) : null,
      tapuBasvuruTarihi: form.tapuBasvuruTarihi || null,
      tapuRandevuTarihi: form.tapuRandevuTarihi || null,
      tapuTamamlanmaTarihi: form.tapuTamamlanmaTarihi || null,
      heirs: heirs.filter((h) => h.cashCariId).map((h) => ({ cashCariId: h.cashCariId, mirasPayi: parseFloat(h.mirasPayi) || 0, tckn: h.tckn || null, yakinlikDerecesi: h.yakinlikDerecesi, vekilCariId: h.vekilVar && h.vekilCariId ? h.vekilCariId : null })),
      expenses: expenses.filter((e) => parseFloat(e.tutar) > 0).map((e) => ({ kalemTipi: e.kalemTipi, tutar: parseFloat(e.tutar), odemeTarihi: e.odemeTarihi || null, accountId: e.accountId || null, currency: e.currency })),
    }
    const url = editId ? `/api/tapu/miras-intikal/${editId}` : '/api/tapu/miras-intikal'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success(editId ? 'Güncellendi' : 'Kayıt oluşturuldu')
        onSuccess()
      })
      .catch((err) => toast.error(err?.message || 'Kayıt kaydedilemedi'))
      .finally(() => setSaving(false))
  }

  const addHeir = () => setHeirs((h) => [...h, emptyHeir()])
  const removeHeir = (id: string) => setHeirs((h) => (h.length <= 1 ? h : h.filter((x) => x.id !== id)))
  const updateHeir = (id: string, key: keyof HeirRow, value: string | boolean) => setHeirs((h) => h.map((x) => (x.id === id ? { ...x, [key]: value } : x)))

  const addExpense = () => setExpenses((e) => [...e, emptyExpense()])
  const removeExpense = (id: string) => setExpenses((e) => (e.length <= 1 ? e : e.filter((x) => x.id !== id)))
  const updateExpense = (id: string, key: keyof ExpenseRow, value: string) => setExpenses((ex) => ex.map((x) => (x.id === id ? { ...x, [key]: value } : x)))

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k || 'genel')}>
        <Nav variant="tabs" className="mb-3 flex-nowrap overflow-auto nav-tabs-scroll" style={{ scrollbarWidth: 'thin' }}>
          <Nav.Item><Nav.Link eventKey="genel">1. Genel</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="heirs">2. Mirasçılar</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="tapu">3. Tapu</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="vergi">4. Vergi</Nav.Link></Nav.Item>
          <Nav.Item><Nav.Link eventKey="belge">5. Belgeler</Nav.Link></Nav.Item>
        </Nav>

        <Tab.Content>
        <Tab.Pane eventKey="genel">
          <h6 className="text-muted mb-2 mt-0">Dosya genel bilgileri</h6>
          {editId && intikalDosyaNo && <p className="small"><strong>İntikal dosya no:</strong> {intikalDosyaNo}</p>}
          <Row className="g-2 mb-2">
            <Col xs={12} md={6}>
              <Form.Label>Taşınmaz *</Form.Label>
              <Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)} required>
                <option value="">Seçiniz</option>
                {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </Form.Select>
            </Col>
            <Col xs={12} md={6}>
              <Form.Label>Vefat eden malik (cari) *</Form.Label>
              <div className="d-flex gap-1">
                <Form.Select value={form.deceasedCariId} onChange={(e) => update('deceasedCariId', e.target.value)} required className="flex-grow-1">
                  <option value="">Seçiniz</option>
                  {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Form.Select>
                {onOpenAddCari && <Button type="button" variant="outline-secondary" size="sm" onClick={onOpenAddCari}>+ Cari</Button>}
              </div>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>TCKN / VKN (cari kartından)</Form.Label>
              <Form.Control type="text" value={tcknVknFromCari} readOnly placeholder="Cari seçilince gelir" />
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>Ölüm tarihi *</Form.Label>
              <Form.Control type="date" value={form.deathDate} onChange={(e) => update('deathDate', e.target.value)} required />
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>Ölüm yeri</Form.Label>
              <Form.Control type="text" value={form.olumYeri} onChange={(e) => update('olumYeri', e.target.value)} placeholder="Örn. İstanbul" />
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>İntikal türü</Form.Label>
              <Form.Select value={form.intikalTuru} onChange={(e) => update('intikalTuru', e.target.value)}>
                <option value="">Seçiniz</option>
                {INTIKAL_TURU_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Form.Select>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>Sorumlu personel</Form.Label>
              <Form.Select value={form.assignedUserId} onChange={(e) => update('assignedUserId', e.target.value)}>
                <option value="">Seçiniz</option>
                {users.map((u) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}
              </Form.Select>
            </Col>
            <Col xs={12} sm={6} md={4}>
              <Form.Label>Süreç başlangıç tarihi</Form.Label>
              <Form.Control type="date" value={form.processStartDate} onChange={(e) => update('processStartDate', e.target.value)} />
            </Col>
            <Col xs={12} sm={6} md={6}>
              <Form.Label>Durum</Form.Label>
              <Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>
                {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Form.Select>
            </Col>
            <Col xs={12}>
              <Form.Label>Dosya açıklaması / not</Form.Label>
              <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Açıklama..." />
            </Col>
          </Row>
        </Tab.Pane>

        <Tab.Pane eventKey="heirs">
          <h6 className="text-muted mb-2 mt-0">Mirasçı bilgileri</h6>
          {mirasPayiUyari && <p className="text-warning small mb-2">Miras payı toplamı %100 olmalıdır. Toplam: %{totalMirasPayi.toFixed(1)}</p>}
          <div className="table-responsive">
          <Table size="sm" className="mb-2">
            <thead>
              <tr>
                <th>Mirasçı cari *</th>
                <th>TCKN</th>
                <th>Yakınlık</th>
                <th>Miras payı (%) *</th>
                <th>Vekil</th>
                <th className="text-end"></th>
              </tr>
            </thead>
            <tbody>
              {heirs.map((h) => (
                <tr key={h.id}>
                      <td>
                    <div className="d-flex gap-1">
                      <Form.Select size="sm" value={h.cashCariId} onChange={(e) => updateHeir(h.id, 'cashCariId', e.target.value)}>
                        <option value="">Seçiniz</option>
                        {caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </Form.Select>
                      {onOpenAddCariForHeir ? <Button type="button" variant="outline-secondary" size="sm" onClick={() => onOpenAddCariForHeir(h.id)}>+</Button> : onOpenAddCari && <Button type="button" variant="outline-secondary" size="sm" onClick={onOpenAddCari}>+</Button>}
                    </div>
                  </td>
                  <td><Form.Control size="sm" value={h.tckn} onChange={(e) => updateHeir(h.id, 'tckn', e.target.value)} placeholder="TCKN" /></td>
                  <td>
                    <Form.Select size="sm" value={h.yakinlikDerecesi} onChange={(e) => updateHeir(h.id, 'yakinlikDerecesi', e.target.value)}>
                      {YAKINLIK_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Form.Select>
                  </td>
                  <td><Form.Control size="sm" type="number" min={0} max={100} step={0.01} value={h.mirasPayi} onChange={(e) => updateHeir(h.id, 'mirasPayi', e.target.value)} placeholder="%" /></td>
                  <td>
                    <Form.Check type="checkbox" checked={h.vekilVar} onChange={(e) => updateHeir(h.id, 'vekilVar', e.target.checked)} label="Var" />
                    {h.vekilVar && <Form.Select size="sm" className="mt-1" value={h.vekilCariId} onChange={(e) => updateHeir(h.id, 'vekilCariId', e.target.value)}><option value="">Vekil cari</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select>}
                  </td>
                  <td><Button type="button" size="sm" variant="outline-danger" onClick={() => removeHeir(h.id)}>Sil</Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
          </div>
          <Button type="button" size="sm" variant="outline-primary" onClick={addHeir}>+ Mirasçı ekle</Button>
        </Tab.Pane>

        <Tab.Pane eventKey="tapu">
          <h6 className="text-muted mb-2 mt-0">Tapu işlem bilgileri</h6>
          <Row className="g-2 mb-2">
            <Col xs={12} sm={6} md={3}><Form.Label>Tapu başvuru tarihi</Form.Label><Form.Control type="date" value={form.tapuBasvuruTarihi} onChange={(e) => update('tapuBasvuruTarihi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Randevu tarihi</Form.Label><Form.Control type="date" value={form.tapuRandevuTarihi} onChange={(e) => update('tapuRandevuTarihi', e.target.value)} /></Col>
            <Col xs={12} md={4}><Form.Label>Tapu müdürlük</Form.Label><Form.Control value={form.tapuMudurluk} onChange={(e) => update('tapuMudurluk', e.target.value)} placeholder="İl/İlçe Tapu Müd." /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Tapu tamamlanma tarihi</Form.Label><Form.Control type="date" value={form.tapuTamamlanmaTarihi} onChange={(e) => update('tapuTamamlanmaTarihi', e.target.value)} /></Col>
            <Col xs={12}><Form.Label>Yeni malik kaydı (özet)</Form.Label><Form.Control as="textarea" rows={2} value={form.tapuYeniMalikKaydi} onChange={(e) => update('tapuYeniMalikKaydi', e.target.value)} /></Col>
          </Row>
          <p className="small text-muted">Tapu belgesi PDF ve yeni malik güncelleme: Kayıt tamamlandıktan sonra detay ekranından yapılır.</p>
        </Tab.Pane>

        <Tab.Pane eventKey="vergi">
          <h6 className="text-muted mb-2 mt-0">Veraset ilamı (Adliye)</h6>
          <Row className="g-2 mb-3">
            <Col xs={12} sm={6} md={3}><Form.Label>Başvuru tarihi</Form.Label><Form.Control type="date" value={form.adliyeBasvuruTarihi} onChange={(e) => update('adliyeBasvuruTarihi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Dosya no</Form.Label><Form.Control value={form.adliyeDosyaNo} onChange={(e) => update('adliyeDosyaNo', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Mahkeme / Sulh Hukuk</Form.Label><Form.Control value={form.adliyeMahkeme} onChange={(e) => update('adliyeMahkeme', e.target.value)} placeholder="Sulh Hukuk Mah." /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Karar tarihi</Form.Label><Form.Control type="date" value={form.adliyeKararTarihi} onChange={(e) => update('adliyeKararTarihi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Durum</Form.Label><Form.Select value={form.adliyeDurum} onChange={(e) => update('adliyeDurum', e.target.value)}><option value="">—</option>{ADLIYE_DURUM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Form.Select></Col>
          </Row>
          <p className="small text-muted">Veraset ilamı PDF: Kaydettikten sonra detay ekranından yükleyin.</p>

          <h6 className="text-muted mb-2 mt-3">Veraset ve intikal vergisi</h6>
          <Row className="g-2 mb-2">
            <Col xs={12} sm={6} md={3}><Form.Label>Vergi dairesi</Form.Label><Form.Control value={form.vergiDairesi} onChange={(e) => update('vergiDairesi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>Beyan yılı</Form.Label><Form.Control type="number" value={form.vergiBeyanYili} onChange={(e) => update('vergiBeyanYili', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>Beyan tarihi</Form.Label><Form.Control type="date" value={form.vergiBeyanTarihi} onChange={(e) => update('vergiBeyanTarihi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>Matrah</Form.Label><Form.Control type="number" step="0.01" value={form.vergiMatrah} onChange={(e) => update('vergiMatrah', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>Hesaplanan vergi</Form.Label><Form.Control type="number" step="0.01" value={form.vergiTahakkuk} onChange={(e) => update('vergiTahakkuk', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>Taksit sayısı</Form.Label><Form.Control type="number" value={form.vergiTaksitSayisi} onChange={(e) => update('vergiTaksitSayisi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={2}><Form.Label>İlk taksit tarihi</Form.Label><Form.Control type="date" value={form.vergiIlkTaksitTarihi} onChange={(e) => update('vergiIlkTaksitTarihi', e.target.value)} /></Col>
          </Row>

          <h6 className="text-muted mb-2 mt-3">Taşınmaz değer bilgisi</h6>
          <Row className="g-2">
            <Col xs={12} sm={6} md={3}><Form.Label>Rayiç bedel</Form.Label><Form.Control type="number" step="0.01" value={form.rayicBedel} onChange={(e) => update('rayicBedel', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Ekspertiz değeri</Form.Label><Form.Control type="number" step="0.01" value={form.ekspertizDegeri} onChange={(e) => update('ekspertizDegeri', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Değerleme kaynağı</Form.Label><Form.Select value={form.degerlemeKaynagi} onChange={(e) => update('degerlemeKaynagi', e.target.value)}><option value="">—</option>{DEGERLEME_KAYNAGI_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Form.Select></Col>
          </Row>
        </Tab.Pane>

        <Tab.Pane eventKey="belge">
          <h6 className="text-muted mb-2 mt-0">Belediye</h6>
          <Row className="g-2 mb-3">
            <Col xs={12} sm={6} md={3}><Form.Label>Emlak beyan güncelleme tarihi</Form.Label><Form.Control type="date" value={form.belediyeBeyanTarihi} onChange={(e) => update('belediyeBeyanTarihi', e.target.value)} /></Col>
            <Col xs={12} sm={6} md={3}><Form.Label>Belediye harcı</Form.Label><Form.Control type="number" step="0.01" value={form.belediyeHarc} onChange={(e) => update('belediyeHarc', e.target.value)} /></Col>
            <Col xs={12} md={6}><Form.Label>Yeni malik bildirimi</Form.Label><Form.Control value={form.belediyeYeniMalikBildirimi} onChange={(e) => update('belediyeYeniMalikBildirimi', e.target.value)} /></Col>
          </Row>

          <h6 className="text-muted mb-2">Masraf & ödeme (finans entegre)</h6>
          <p className="small text-muted">Ödeme girilince detay ekranından finansa aktarılabilir.</p>
          <div className="table-responsive">
          <Table size="sm">
            <thead><tr><th>Kalem</th><th>Tutar</th><th>Ödeme tarihi</th><th>Kasa/Banka</th><th></th></tr></thead>
            <tbody>
              {expenses.map((ex) => (
                <tr key={ex.id}>
                  <td>
                    <Form.Select size="sm" value={ex.kalemTipi} onChange={(e) => updateExpense(ex.id, 'kalemTipi', e.target.value)}>
                      {MASRAF_KALEM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Form.Select>
                  </td>
                  <td><Form.Control size="sm" type="number" step="0.01" value={ex.tutar} onChange={(e) => updateExpense(ex.id, 'tutar', e.target.value)} placeholder="0" /></td>
                  <td><Form.Control size="sm" type="date" value={ex.odemeTarihi} onChange={(e) => updateExpense(ex.id, 'odemeTarihi', e.target.value)} /></td>
                  <td><Form.Select size="sm" value={ex.accountId} onChange={(e) => updateExpense(ex.id, 'accountId', e.target.value)}><option value="">Seçiniz</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Form.Select></td>
                  <td><Button type="button" size="sm" variant="outline-danger" onClick={() => removeExpense(ex.id)}>Sil</Button></td>
                </tr>
              ))}
            </tbody>
          </Table>
          </div>
          <Button type="button" size="sm" variant="outline-primary" onClick={addExpense}>+ Masraf ekle</Button>
          <p className="small text-muted mt-3">Ölüm belgesi, veraset ilamı, vergi beyannamesi, tahakkuk fişi, ödeme dekontu, tapu devir, noter vekaletname PDF’leri: Kaydettikten sonra dosya detayından yükleyin.</p>
        </Tab.Pane>
        </Tab.Content>
      </Tab.Container>

      <div className="d-flex gap-2 justify-content-end mt-3">
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
