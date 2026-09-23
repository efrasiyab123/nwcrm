'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'
import AddCariModal from '../../../finans/components/AddCariModal'

const DOC_TYPE_LABELS: Record<string, string> = {
  TAPU_SENEDI: 'Tapu senedi / devir belgesi',
  RANDEVU: 'Randevu belgesi',
  DEKONT: 'Dekont / ödeme belgesi',
  KIMLIK_VEKALET: 'Kimlik / vekalet',
  DIGER: 'Diğer',
}

function customerLabel(c: { adSoyad: string; firmaAdi: string | null }) {
  return [c.firmaAdi, c.adSoyad].filter(Boolean).join(' / ') || c.adSoyad
}

type Props = {
  properties: { id: string; title: string }[]
  maliks: { id: string; adSoyad: string; firmaAdi: string | null }[]
  customers: { id: string; adSoyad: string; firmaAdi: string | null }[]
  caris: { id: string; name: string }[]
  banks: { id: string; bankName: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
  onCariRefetch?: () => void
  onMalikMusteriRefetch?: () => void
}

export default function TapuForm({ properties, maliks, customers, caris, banks, editId, onSuccess, onCancel, onCariRefetch, onMalikMusteriRefetch }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [showAddCari, setShowAddCari] = useState(false)
  const [pdfQueue, setPdfQueue] = useState<{ docType: string; file: File }[]>([])
  const [pdfDocType, setPdfDocType] = useState('TAPU_SENEDI')
  const pdfInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    propertyId: '',
    transactionType: 'SATIS',
    status: 'DRAFT',
    malikCariId: '',
    malikCustomerId: '',
    musteriCariId: '',
    musteriCustomerId: '',
    vekilCariId: '',
    bankId: '',
    krediDurumu: 'NONE',
    krediTutari: '',
    krediDosyaNo: '',
    islemTarihi: new Date().toISOString().slice(0, 10),
    randevuTarihi: '',
    tapuIl: '',
    tapuIlce: '',
    tapuMudurluk: '',
    notes: '',
    islemBedeli: '',
    currency: 'TRY',
    odemeTipi: 'pesin',
    kapora: '',
    tapuHarci: '',
    masraflar: '',
    komisyon: '',
  })

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }))

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        transactionType: 'SATIS',
        status: 'DRAFT',
        malikCariId: '',
        malikCustomerId: '',
        musteriCariId: '',
        musteriCustomerId: '',
        vekilCariId: '',
        bankId: '',
        krediDurumu: 'NONE',
        krediTutari: '',
        krediDosyaNo: '',
        islemTarihi: new Date().toISOString().slice(0, 10),
        randevuTarihi: '',
        tapuIl: '',
        tapuIlce: '',
        tapuMudurluk: '',
        notes: '',
        islemBedeli: '',
        currency: 'TRY',
        odemeTipi: 'pesin',
        kapora: '',
        tapuHarci: '',
        masraflar: '',
        komisyon: '',
      })
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/tapu/transactions/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          transactionType: d.transactionType ?? 'SATIS',
          status: d.status ?? 'DRAFT',
          malikCariId: d.malikCariId ?? '',
          malikCustomerId: d.malikCustomerId ?? '',
          musteriCariId: d.musteriCariId ?? '',
          musteriCustomerId: d.musteriCustomerId ?? '',
          vekilCariId: d.vekilCariId ?? '',
          bankId: d.bankId ?? '',
          krediDurumu: d.krediDurumu ?? 'NONE',
          krediTutari: d.krediTutari != null ? String(d.krediTutari) : '',
          krediDosyaNo: d.krediDosyaNo ?? '',
          islemTarihi: d.islemTarihi ? new Date(d.islemTarihi).toISOString().slice(0, 10) : '',
          randevuTarihi: d.randevuTarihi ? new Date(d.randevuTarihi).toISOString().slice(0, 10) : '',
          tapuIl: d.tapuIl ?? '',
          tapuIlce: d.tapuIlce ?? '',
          tapuMudurluk: d.tapuMudurluk ?? '',
          notes: d.notes ?? '',
          islemBedeli: d.islemBedeli != null ? String(d.islemBedeli) : '',
          currency: d.currency ?? 'TRY',
          odemeTipi: d.odemeTipi ?? 'pesin',
          kapora: d.kapora != null ? String(d.kapora) : '',
          tapuHarci: d.tapuHarci != null ? String(d.tapuHarci) : '',
          masraflar: d.masraflar != null ? String(d.masraflar) : '',
          komisyon: d.komisyon != null ? String(d.komisyon) : '',
        })
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [editId])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId || !form.islemTarihi) {
      toast.warning('Taşınmaz ve işlem tarihi zorunludur.')
      return
    }
    const hasMalik = !!(form.malikCariId || form.malikCustomerId)
    const hasMusteri = !!(form.musteriCariId || form.musteriCustomerId)
    if (!hasMalik) { toast.warning('Malik seçiniz (Malik Ekle ile yeni malik ekleyebilirsiniz).'); return }
    if (!hasMusteri) { toast.warning('Müşteri seçiniz (Müşteri Ekle ile yeni müşteri ekleyebilirsiniz).'); return }
    setSaving(true)
    const payload = {
      ...form,
      malikCariId: form.malikCariId || undefined,
      malikCustomerId: form.malikCustomerId || undefined,
      musteriCariId: form.musteriCariId || undefined,
      musteriCustomerId: form.musteriCustomerId || undefined,
      vekilCariId: form.vekilCariId || undefined,
      bankId: form.bankId || undefined,
      krediTutari: form.krediTutari ? Number(form.krediTutari) : undefined,
      randevuTarihi: form.randevuTarihi || undefined,
      tapuIl: form.tapuIl || undefined,
      tapuIlce: form.tapuIlce || undefined,
      tapuMudurluk: form.tapuMudurluk || undefined,
      notes: form.notes || undefined,
      islemBedeli: form.islemBedeli ? Number(form.islemBedeli) : undefined,
      kapora: form.kapora ? Number(form.kapora) : undefined,
      tapuHarci: form.tapuHarci ? Number(form.tapuHarci) : undefined,
      masraflar: form.masraflar ? Number(form.masraflar) : undefined,
      komisyon: form.komisyon ? Number(form.komisyon) : undefined,
    }
    const url = editId ? `/api/tapu/transactions/${editId}` : '/api/tapu/transactions'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then(async (d) => {
        if (d.error) throw new Error(d.error)
        const transactionId = d.id ?? editId
        if (pdfQueue.length > 0 && transactionId) {
          for (const item of pdfQueue) {
            if (item.file.type !== 'application/pdf') continue
            if (item.file.size > 20 * 1024 * 1024) { toast.warning(`${item.file.name} 20MB üzeri, atlandı.`); continue }
            const fd = new FormData()
            fd.append('file', item.file)
            fd.append('docType', item.docType)
            const up = await fetch(`/api/tapu/transactions/${transactionId}/documents`, { method: 'POST', body: fd })
            const upJson = await up.json()
            if (upJson.error) throw new Error(upJson.error)
          }
          setPdfQueue([])
          toast.success(editId ? 'Güncellendi, PDF\'ler yüklendi.' : 'Tapu işlemi oluşturuldu, PDF\'ler yüklendi.')
        } else {
          toast.success(editId ? 'Güncellendi.' : 'Tapu işlemi oluşturuldu.')
        }
        onSuccess()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const addPdfToQueue = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target as HTMLInputElement).files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') { toast.warning('Sadece PDF.'); return }
    if (file.size > 20 * 1024 * 1024) { toast.warning('Max 20MB.'); return }
    setPdfQueue((q) => [...q, { docType: pdfDocType, file }])
    e.target.value = ''
  }
  const removePdfFromQueue = (index: number) => setPdfQueue((q) => q.filter((_, i) => i !== index))

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <h6 className="text-muted border-bottom pb-1 mb-2">Genel</h6>
      <Row className="g-2">
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Taşınmaz</Form.Label>
            <Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)} required>
              <option value="">Seçiniz</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>İşlem türü</Form.Label>
            <Form.Select value={form.transactionType} onChange={(e) => update('transactionType', e.target.value)}>
              <option value="ALIS">Alış</option>
              <option value="SATIS">Satış</option>
              <option value="DEVIR">Devir</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>Durum</Form.Label>
            <Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>
              <option value="DRAFT">Taslak</option>
              <option value="DOCS_PENDING">Evrak bekleniyor</option>
              <option value="APPOINTMENT_SET">Randevu alındı</option>
              <option value="UNDER_REVIEW">Kontrol aşaması</option>
              <option value="READY_FOR_TRANSFER">İşleme hazır</option>
              <option value="TRANSFER_COMPLETED">Tapu tamamlandı</option>
              <option value="CANCELLED">İptal</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>İşlem tarihi</Form.Label>
            <Form.Control type="date" value={form.islemTarihi} onChange={(e) => update('islemTarihi', e.target.value)} required />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Randevu tarihi</Form.Label>
            <Form.Control type="date" value={form.randevuTarihi} onChange={(e) => update('randevuTarihi', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Taraflar (Cari)</h6>
      <Row className="g-2">
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Malik (satıcı / mevcut sahip)</Form.Label>
            <div className="d-flex gap-1 align-items-center">
              <Form.Select value={form.malikCustomerId} onChange={(e) => { update('malikCustomerId', e.target.value); update('malikCariId', '') }} required={!form.malikCariId}>
                <option value="">Seçiniz</option>
                {maliks.map((c) => (
                  <option key={c.id} value={c.id}>{customerLabel(c)}</option>
                ))}
              </Form.Select>
              <Link href="/owners/add" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">Malik Ekle</Link>
            </div>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Müşteri (alıcı / yeni sahip)</Form.Label>
            <div className="d-flex gap-1 align-items-center">
              <Form.Select value={form.musteriCustomerId} onChange={(e) => { update('musteriCustomerId', e.target.value); update('musteriCariId', '') }} required={!form.musteriCariId}>
                <option value="">Seçiniz</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{customerLabel(c)}</option>
                ))}
              </Form.Select>
              <Link href="/customers/add" target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">Müşteri Ekle</Link>
            </div>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Vekil / Yetkili (opsiyonel)</Form.Label>
            <div className="d-flex gap-1 align-items-center">
              <Form.Select value={form.vekilCariId} onChange={(e) => update('vekilCariId', e.target.value)}>
                <option value="">Seçiniz</option>
                {caris.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Form.Select>
              <Button type="button" variant="outline-primary" size="sm" onClick={() => setShowAddCari(true)} title="Yeni cari ekle">Cari Ekle</Button>
            </div>
          </Form.Group>
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Tapu bilgileri</h6>
      <Row className="g-2">
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tapu il</Form.Label>
            <Form.Control type="text" value={form.tapuIl} onChange={(e) => update('tapuIl', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tapu ilçe</Form.Label>
            <Form.Control type="text" value={form.tapuIlce} onChange={(e) => update('tapuIlce', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tapu müdürlük</Form.Label>
            <Form.Control type="text" value={form.tapuMudurluk} onChange={(e) => update('tapuMudurluk', e.target.value)} />
          </Form.Group>
        </Col>
        <Col xs={12}>
          <Form.Group className="mb-2">
            <Form.Label>Notlar</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Banka / Kredi</h6>
      <Row className="g-2">
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Banka</Form.Label>
            <Form.Select value={form.bankId} onChange={(e) => update('bankId', e.target.value)}>
              <option value="">Seçiniz</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>{b.bankName}</option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Kredi durumu</Form.Label>
            <Form.Select value={form.krediDurumu} onChange={(e) => update('krediDurumu', e.target.value)}>
              <option value="NONE">Yok</option>
              <option value="PRE_APPROVED">Ön onay</option>
              <option value="APPROVED">Onaylı</option>
              <option value="REJECTED">Red</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Kredi tutarı</Form.Label>
            <Form.Control type="number" step="0.01" value={form.krediTutari} onChange={(e) => update('krediTutari', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Kredi dosya no</Form.Label>
            <Form.Control type="text" value={form.krediDosyaNo} onChange={(e) => update('krediDosyaNo', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Finansal (opsiyonel)</h6>
      <Row className="g-2">
        <Col md={3}>
          <Form.Group className="mb-2">
            <Form.Label>İşlem bedeli</Form.Label>
            <Form.Control type="number" step="0.01" value={form.islemBedeli} onChange={(e) => update('islemBedeli', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Para birimi</Form.Label>
            <Form.Select value={form.currency} onChange={(e) => update('currency', e.target.value)}>
              <option value="TRY">TRY</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Ödeme tipi</Form.Label>
            <Form.Select value={form.odemeTipi} onChange={(e) => update('odemeTipi', e.target.value)}>
              <option value="pesin">Peşin</option>
              <option value="taksit">Taksit</option>
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Kapora</Form.Label>
            <Form.Control type="number" step="0.01" value={form.kapora} onChange={(e) => update('kapora', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Tapu harcı</Form.Label>
            <Form.Control type="number" step="0.01" value={form.tapuHarci} onChange={(e) => update('tapuHarci', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Masraflar</Form.Label>
            <Form.Control type="number" step="0.01" value={form.masraflar} onChange={(e) => update('masraflar', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={2}>
          <Form.Group className="mb-2">
            <Form.Label>Komisyon</Form.Label>
            <Form.Control type="number" step="0.01" value={form.komisyon} onChange={(e) => update('komisyon', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>

      <h6 className="text-muted border-bottom pb-1 mb-2 mt-3">Belgeler (PDF)</h6>
      <p className="small text-muted mb-2">Kayıt kaydedildikten sonra seçtiğiniz PDF’ler bu işleme yüklenecektir. Sadece PDF, max 20MB.</p>
      <Row className="g-2 align-items-end mb-2">
        <Col md={4}>
          <Form.Label className="small">Belge türü</Form.Label>
          <Form.Select value={pdfDocType} onChange={(e) => setPdfDocType(e.target.value)} size="sm">
            {Object.entries(DOC_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Form.Select>
        </Col>
        <Col md={4}>
          <input type="file" accept="application/pdf" ref={pdfInputRef} className="d-none" onChange={addPdfToQueue} />
          <Button type="button" size="sm" variant="outline-secondary" onClick={() => pdfInputRef.current?.click()}>PDF seç / Ekle</Button>
        </Col>
      </Row>
      {pdfQueue.length > 0 && (
        <ul className="list-unstyled small mb-3">
          {pdfQueue.map((item, i) => (
            <li key={i} className="d-flex align-items-center gap-2 mb-1">
              <span>{DOC_TYPE_LABELS[item.docType] ?? item.docType}</span>
              <span className="text-muted">— {item.file.name}</span>
              <Button type="button" size="sm" variant="outline-danger" className="py-0 px-1" onClick={() => removePdfFromQueue(i)}>Kaldır</Button>
            </li>
          ))}
        </ul>
      )}

      <AddCariModal
        show={showAddCari}
        onHide={() => setShowAddCari(false)}
        onSuccess={(created) => {
          if (created) update('vekilCariId', created.id)
          onCariRefetch?.()
          setShowAddCari(false)
        }}
      />

      <div className="d-flex justify-content-end gap-2 mt-4">
        <Button variant="secondary" onClick={onCancel}>İptal</Button>
        <Button variant="primary" type="submit" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
