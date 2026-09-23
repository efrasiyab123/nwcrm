'use client'

import { useState } from 'react'
import { Form, Row, Col, Button, Card } from 'react-bootstrap'
import { toast } from 'react-toastify'

const BEYAN_TURU = [{ value: 'Satis', label: 'Satış' }, { value: 'Kira', label: 'Kira' }, { value: 'Diger', label: 'Diğer' }]
const DURUM_OPTIONS = [{ value: 'Yeni', label: 'Yeni' }, { value: 'Devam', label: 'Devam' }, { value: 'Tamamlandi', label: 'Tamamlandı' }, { value: 'Iptal', label: 'İptal' }]
const KAYIT_STATUSU_OPTIONS = [{ value: 'Aktif', label: 'Aktif' }, { value: 'Pasif', label: 'Pasif' }]
const BORC_TURU = [
  { value: 'Emlak Vergisi', label: 'Emlak Vergisi' },
  { value: 'CTV', label: 'ÇTV' },
  { value: 'ImarHarci', label: 'İmar harcı' },
  { value: 'RuhsatHarci', label: 'Ruhsat harcı' },
  { value: 'YapiDenetim', label: 'Yapı denetim ücreti' },
  { value: 'Ceza', label: 'Ceza' },
  { value: 'Diger', label: 'Diğer' },
]

type PropertyItem = { id: string; title: string }
type MalikItem = { id: string; adSoyad: string; firmaAdi: string | null }

type DebtRow = { id?: string; tur: string; turAciklama: string; tutar: string; sonOdemeTarihi: string; odendi: boolean; makbuzPath: string }

type KasaRow = { hareket: 'IN' | 'OUT'; tutar: string; tarih: string; aciklama: string }

type Props = {
  properties: PropertyItem[]
  malikler: MalikItem[]
  onSuccess: () => void
  onCancel: () => void
}

export default function BeyanForm({ properties, malikler, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [propertyId, setPropertyId] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [debts, setDebts] = useState<DebtRow[]>([{ tur: 'Emlak Vergisi', turAciklama: '', tutar: '', sonOdemeTarihi: '', odendi: false, makbuzPath: '' }])
  const [kasaRows, setKasaRows] = useState<KasaRow[]>([{ hareket: 'IN', tutar: '', tarih: new Date().toISOString().slice(0, 10), aciklama: '' }])
  const [uploadingEkb, setUploadingEkb] = useState(false)
  const [uploadingBeyan, setUploadingBeyan] = useState(false)
  const [uploadingYetki, setUploadingYetki] = useState(false)
  const [debtUploading, setDebtUploading] = useState<number | null>(null)

  const [form, setForm] = useState({
    binaNumarataj: '',
    ekbSinifi: '',
    ekbBelgeNo: '',
    ekbSonGecerlilik: '',
    ekbDosyaPath: '',
    beyanTuru: 'Satis',
    durum: 'Yeni',
    kayitStatusu: 'Aktif',
    belediyeAdi: '',
    sicilNo: '',
    beyanBedeli: '',
    beyanTarihi: new Date().toISOString().slice(0, 10),
    gecerlilikTarihi: '',
    hatirlatmaTarihi: '',
    beyanBelgesiPath: '',
    bildirimGonderildi: false,
    muhatapAdi: '',
    muhatapRol: '',
    muhatapTelefon: '',
    muhatapEmail: '',
    yetkiAlindi: false,
    yetkiTarihi: '',
    yetkiBelgesiPath: '',
    iletisimLoglari: '',
    adminNotu: '',
  })

  const update = (key: string, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))

  const doUpload = (file: File, field: 'ekbDosyaPath' | 'beyanBelgesiPath' | 'yetkiBelgesiPath') => {
    const fd = new FormData()
    fd.append('file', file)
    const setLoading = field === 'ekbDosyaPath' ? setUploadingEkb : field === 'beyanBelgesiPath' ? setUploadingBeyan : setUploadingYetki
    setLoading(true)
    return fetch('/api/upload', { method: 'POST', body: fd })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        const url = d.files?.[0]?.url
        if (!url) throw new Error('Yükleme yanıtı geçersiz')
        update(field, url)
      })
      .finally(() => setLoading(false))
  }

  const addDebt = () => setDebts((d) => [...d, { tur: 'Emlak Vergisi', turAciklama: '', tutar: '', sonOdemeTarihi: '', odendi: false, makbuzPath: '' }])
  const removeDebt = (i: number) => setDebts((d) => d.filter((_, idx) => idx !== i))
  const addKasa = () => setKasaRows((k) => [...k, { hareket: 'IN', tutar: '', tarih: new Date().toISOString().slice(0, 10), aciklama: '' }])
  const removeKasa = (i: number) => setKasaRows((k) => k.filter((_, idx) => idx !== i))
  const updateKasa = (i: number, key: keyof KasaRow, value: string) => {
    setKasaRows((k) => k.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)))
  }
  const updateDebt = (i: number, key: keyof DebtRow, value: string | boolean) => {
    setDebts((d) => d.map((row, idx) => (idx === i ? { ...row, [key]: value } : row)))
  }
  const uploadDebtMakbuz = (i: number, file: File) => {
    const fd = new FormData()
    fd.append('file', file)
    setDebtUploading(i)
    fetch('/api/upload', { method: 'POST', body: fd })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        const url = d.files?.[0]?.url
        if (url) updateDebt(i, 'makbuzPath', url)
      })
      .finally(() => setDebtUploading(null))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!propertyId && !customerId) {
      toast.warning('En az mülk veya malik seçin.')
      return
    }
    const invalidDebt = debts.find((d) => d.tutar !== '' && Number(d.tutar) > 0 && d.tur === 'Diger' && !d.turAciklama?.trim())
    if (invalidDebt) {
      toast.warning('Borç türü "Diğer" seçildiğinde açıklama girin.')
      return
    }
    setSaving(true)
    const payload = {
      propertyId: propertyId || undefined,
      customerId: customerId || undefined,
      ...form,
      ekbSonGecerlilik: form.ekbSonGecerlilik || undefined,
      gecerlilikTarihi: form.gecerlilikTarihi || undefined,
      hatirlatmaTarihi: form.hatirlatmaTarihi || undefined,
      yetkiTarihi: form.yetkiTarihi || undefined,
      beyanBedeli: form.beyanBedeli ? Number(form.beyanBedeli) : undefined,
      debts: debts
        .filter((d) => d.tutar !== '' && Number(d.tutar) > 0)
        .map((d) => ({
          tur: d.tur,
          turAciklama: d.tur === 'Diger' ? d.turAciklama : undefined,
          tutar: Number(d.tutar),
          sonOdemeTarihi: d.sonOdemeTarihi || undefined,
          odendi: d.odendi,
          makbuzPath: d.makbuzPath || undefined,
        })),
      kasaHareketleri: kasaRows
        .filter((k) => k.tutar !== '' && Number(k.tutar) > 0)
        .map((k) => ({
          hareket: k.hareket,
          tutar: Number(k.tutar),
          tarih: k.tarih || undefined,
          aciklama: k.aciklama || undefined,
        })),
    }
    fetch('/api/vergi/beyan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Beyan eklendi.')
        onSuccess()
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setSaving(false))
  }

  return (
    <Form onSubmit={handleSubmit}>
      {/* A. MÜLK / MALİK / BİNA DETAYLARI */}
      <Card className="mb-3">
        <Card.Header><strong>A. Mülk / Malik / Bina detayları</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>İlgili mülk *</Form.Label>
                <Form.Select value={propertyId} onChange={(e) => setPropertyId(e.target.value)}>
                  <option value="">Seçiniz...</option>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </Form.Select>
                <Form.Text className="text-muted">Mülk seçilince numarataj ve EKB alanları doldurulabilir (düzenlenebilir).</Form.Text>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Sistemdeki malik (contact)</Form.Label>
                <Form.Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                  <option value="">(Seçilmeyebilir)</option>
                  {malikler.map((c) => <option key={c.id} value={c.id}>{c.firmaAdi || c.adSoyad}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Bina numarataj no</Form.Label>
                <Form.Control value={form.binaNumarataj} onChange={(e) => update('binaNumarataj', e.target.value)} placeholder="123/45" />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>EKB sınıfı</Form.Label>
                <Form.Control value={form.ekbSinifi} onChange={(e) => update('ekbSinifi', e.target.value)} placeholder="B, C, D" />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>EKB belge no</Form.Label>
                <Form.Control value={form.ekbBelgeNo} onChange={(e) => update('ekbBelgeNo', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>EKB son geçerlilik</Form.Label>
                <Form.Control type="date" value={form.ekbSonGecerlilik} onChange={(e) => update('ekbSonGecerlilik', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>EKB dosyası (PDF/JPG/PNG)</Form.Label>
                <Form.Control type="file" accept=".pdf,image/*" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) doUpload(f, 'ekbDosyaPath'); e.target.value = '' }} disabled={uploadingEkb} />
                {form.ekbDosyaPath ? <small className="text-success">Yüklendi</small> : <small className="text-muted">Dosya seçilmedi</small>}
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* B. BEYAN DETAYLARI */}
      <Card className="mb-3">
        <Card.Header><strong>B. Beyan detayları</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Beyan türü</Form.Label>
                <Form.Select value={form.beyanTuru} onChange={(e) => update('beyanTuru', e.target.value)}>
                  {BEYAN_TURU.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Durum</Form.Label>
                <Form.Select value={form.durum} onChange={(e) => update('durum', e.target.value)}>
                  {DURUM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Kayıt statüsü</Form.Label>
                <Form.Select value={form.kayitStatusu} onChange={(e) => update('kayitStatusu', e.target.value)}>
                  {KAYIT_STATUSU_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col md={3}>
              <Form.Group className="mb-2">
                <Form.Label>Belediye adı</Form.Label>
                <Form.Control value={form.belediyeAdi} onChange={(e) => update('belediyeAdi', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={2}>
              <Form.Group className="mb-2">
                <Form.Label>Sicil no</Form.Label>
                <Form.Control value={form.sicilNo} onChange={(e) => update('sicilNo', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Beyan bedeli (₺)</Form.Label>
                <Form.Control type="number" step={0.01} value={form.beyanBedeli} onChange={(e) => update('beyanBedeli', e.target.value)} />
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* C. TARİH BİLGİLERİ */}
      <Card className="mb-3">
        <Card.Header><strong>C. Tarih bilgileri</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Beyan tarihi</Form.Label>
                <Form.Control type="date" value={form.beyanTarihi} onChange={(e) => update('beyanTarihi', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Geçerlilik</Form.Label>
                <Form.Control type="date" value={form.gecerlilikTarihi} onChange={(e) => update('gecerlilikTarihi', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Hatırlatma</Form.Label>
                <Form.Control type="date" value={form.hatirlatmaTarihi} onChange={(e) => update('hatirlatmaTarihi', e.target.value)} />
                <Form.Text className="text-muted">Boşsa 7 gün önce hatırlatma kullanılabilir.</Form.Text>
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* D. DOSYA VE BİLDİRİM */}
      <Card className="mb-3">
        <Card.Header><strong>D. Dosya ve bildirim</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Label>Beyan belgesi (PDF/JPG/PNG)</Form.Label>
                <Form.Control type="file" accept=".pdf,image/*" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) doUpload(f, 'beyanBelgesiPath'); e.target.value = '' }} disabled={uploadingBeyan} />
                {form.beyanBelgesiPath ? <small className="text-success">Yüklendi</small> : <small className="text-muted">Dosya seçilmedi</small>}
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-2">
                <Form.Check type="switch" label="Bildirim gönderildi" checked={form.bildirimGonderildi} onChange={(e) => update('bildirimGonderildi', e.target.checked)} />
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* E. MUHATAP */}
      <Card className="mb-3">
        <Card.Header><strong>E. Muhatap</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={4}><Form.Group className="mb-2"><Form.Label>Muhatap adı</Form.Label><Form.Control value={form.muhatapAdi} onChange={(e) => update('muhatapAdi', e.target.value)} /></Form.Group></Col>
            <Col md={4}><Form.Group className="mb-2"><Form.Label>Rol / sıfat</Form.Label><Form.Control value={form.muhatapRol} onChange={(e) => update('muhatapRol', e.target.value)} /></Form.Group></Col>
            <Col md={4}><Form.Group className="mb-2"><Form.Label>Telefon</Form.Label><Form.Control value={form.muhatapTelefon} onChange={(e) => update('muhatapTelefon', e.target.value)} /></Form.Group></Col>
            <Col md={6}><Form.Group className="mb-2"><Form.Label>E-posta</Form.Label><Form.Control type="email" value={form.muhatapEmail} onChange={(e) => update('muhatapEmail', e.target.value)} /></Form.Group></Col>
          </Row>
        </Card.Body>
      </Card>

      {/* F. YETKİ DURUMU */}
      <Card className="mb-3">
        <Card.Header><strong>F. Yetki durumu</strong></Card.Header>
        <Card.Body>
          <Row className="g-2">
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Check type="switch" label="Yetki alındı" checked={form.yetkiAlindi} onChange={(e) => update('yetkiAlindi', e.target.checked)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Yetki tarihi</Form.Label>
                <Form.Control type="date" value={form.yetkiTarihi} onChange={(e) => update('yetkiTarihi', e.target.value)} />
              </Form.Group>
            </Col>
            <Col md={4}>
              <Form.Group className="mb-2">
                <Form.Label>Yetki belgesi</Form.Label>
                <Form.Control type="file" accept=".pdf,image/*" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) doUpload(f, 'yetkiBelgesiPath'); e.target.value = '' }} disabled={uploadingYetki} />
                {form.yetkiBelgesiPath ? <small className="text-success">Yüklendi</small> : null}
              </Form.Group>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* G. VERGİ BORÇLARI / TAKSİTLER */}
      <Card className="mb-3">
        <Card.Header><strong>G. Vergi borçları / Taksitler</strong></Card.Header>
        <Card.Body>
          <p className="small text-muted">İstediğin kadar borç satırı ekleyebilirsin.</p>
          <Button type="button" variant="outline-primary" size="sm" className="mb-2" onClick={addDebt}>+ Borç Ekle</Button>
          {debts.map((d, i) => (
            <Row key={i} className="g-2 align-items-end mb-2 border rounded p-2">
              <Col xs="auto"><Button type="button" variant="outline-danger" size="sm" onClick={() => removeDebt(i)}>×</Button></Col>
              <Col md={2}>
                <Form.Select value={d.tur} onChange={(e) => updateDebt(i, 'tur', e.target.value)}>
                  {BORC_TURU.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </Form.Select>
              </Col>
              {d.tur === 'Diger' && (
                <Col md={2}>
                  <Form.Control placeholder="Diğer açıklama (zorunlu)" value={d.turAciklama} onChange={(e) => updateDebt(i, 'turAciklama', e.target.value)} />
                </Col>
              )}
              <Col md={2}>
                <Form.Control type="number" step={0.01} placeholder="Tutar" value={d.tutar} onChange={(e) => updateDebt(i, 'tutar', e.target.value)} />
              </Col>
              <Col md={2}>
                <Form.Control type="date" value={d.sonOdemeTarihi} onChange={(e) => updateDebt(i, 'sonOdemeTarihi', e.target.value)} placeholder="Son ödeme" />
              </Col>
              <Col md={1}>
                <Form.Check type="checkbox" label="Ödendi" checked={d.odendi} onChange={(e) => updateDebt(i, 'odendi', e.target.checked)} />
              </Col>
              <Col md={3}>
                <Form.Label className="small">Makbuz / PDF</Form.Label>
                {d.makbuzPath ? <small className="d-block text-success">Yüklendi</small> : <small className="text-muted">Makbuz yok</small>}
                <Form.Control type="file" accept=".pdf,image/*" disabled={debtUploading === i} onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) uploadDebtMakbuz(i, f); e.target.value = '' }} />
                <Form.Text className="text-muted small">Yeni dosya seçersen eski yolun yerine yazılır.</Form.Text>
              </Col>
            </Row>
          ))}
        </Card.Body>
      </Card>

      {/* H. KASA — Bu beyana ait girdi/çıktı (gelen/giden) */}
      <Card className="mb-3 border-primary">
        <Card.Header className="bg-light"><strong>H. Kasa</strong> — Girdi (gelen) / Çıktı (giden) hareketleri</Card.Header>
        <Card.Body>
          <p className="small text-muted mb-2">Gelen = aldığımız para, Giden = ödediğimiz. Bu beyanın ayrı kasası olacak; istediğin kadar hareket ekleyebilirsin.</p>
          <Button type="button" variant="outline-primary" size="sm" className="mb-2" onClick={addKasa}>+ Kasa hareketi ekle</Button>
          {kasaRows.map((k, i) => (
            <Row key={i} className="g-2 align-items-end mb-2 border rounded p-2">
              <Col xs="auto"><Button type="button" variant="outline-danger" size="sm" onClick={() => removeKasa(i)}>×</Button></Col>
              <Col md={2}>
                <Form.Select value={k.hareket} onChange={(e) => updateKasa(i, 'hareket', e.target.value as 'IN' | 'OUT')}>
                  <option value="IN">Gelen (aldığımız)</option>
                  <option value="OUT">Giden (ödediğimiz)</option>
                </Form.Select>
              </Col>
              <Col md={2}>
                <Form.Control type="number" step={0.01} placeholder="Tutar" value={k.tutar} onChange={(e) => updateKasa(i, 'tutar', e.target.value)} />
              </Col>
              <Col md={2}>
                <Form.Control type="date" value={k.tarih} onChange={(e) => updateKasa(i, 'tarih', e.target.value)} />
              </Col>
              <Col md={4}>
                <Form.Control type="text" placeholder="Açıklama (örn: Ruhsat harcı tahsilatı)" value={k.aciklama} onChange={(e) => updateKasa(i, 'aciklama', e.target.value)} />
              </Col>
            </Row>
          ))}
        </Card.Body>
      </Card>

      {/* I. NOTLAR */}
      <Card className="mb-3">
        <Card.Header><strong>I. Notlar</strong></Card.Header>
        <Card.Body>
          <Form.Group className="mb-2">
            <Form.Label>İletişim logları</Form.Label>
            <Form.Control as="textarea" rows={2} placeholder="Görüşme notları..." value={form.iletisimLoglari} onChange={(e) => update('iletisimLoglari', e.target.value)} />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label className="text-danger">Admin notu</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.adminNotu} onChange={(e) => update('adminNotu', e.target.value)} />
          </Form.Group>
        </Card.Body>
      </Card>

      <div className="d-flex gap-2">
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
      </div>
    </Form>
  )
}
