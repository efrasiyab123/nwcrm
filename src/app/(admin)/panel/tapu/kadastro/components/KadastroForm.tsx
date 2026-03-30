'use client'

import { useEffect, useState } from 'react'
import { Button, Col, Form, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_OPTIONS: Record<string, string> = {
  DRAFT: 'Taslak',
  APPLIED: 'Başvuru Yapıldı',
  UNDER_REVIEW: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}

const ISLEM_TURU_OPTIONS: Record<string, string> = {
  YOLU_OLMAYAN: 'Yolu Olmayan Parsel Takibi',
  IMAR_INCELEME: 'İmar Durumu İncelemesi',
  IFRAZ: 'İfraz (Parsel Bölme)',
  TEVHID: 'Tevhid (Parsel Birleştirme)',
  YOLA_TERK: 'Yola Terk',
  SINIR_DUZELTME: 'Sınır Düzeltme',
  ALAN_GUNCELLEME: 'Alan Güncelleme',
  NITELIK_DEGISIM_TAKIP: 'Niteliği Değişecek Parsel Takibi',
  KADASTRO_ITIRAZ: 'Kadastro Tespit İtirazı',
  DIGER: 'Diğer',
}

type Props = {
  properties: { id: string; title: string; city?: string | null; district?: string | null; neighborhood?: string | null }[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  caris: { id: string; name: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
}

export default function KadastroForm({ properties, users, caris, editId, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [form, setForm] = useState({
    propertyId: '',
    islemTuru: 'DIGER',
    status: 'DRAFT',
    malikCariId: '',
    il: '',
    ilce: '',
    mahalle: '',
    ada: '',
    parsel: '',
    yuzolcumu: '',
    mevcutNitelik: '',
    tapuTuru: '',
    yoluVarMi: true,
    yolaCephesi: '',
    kadastroYolDurumuAciklama: '',
    fiiliYolVarMi: true,
    yolAcilmasiGerekliMi: false,
    yolaTerkGerekiyorMu: false,
    imarVarMi: false,
    imarTuru: '',
    taks: '',
    kaks: '',
    katIzni: '',
    emsal: '',
    belediyeOnayTarihi: '',
    imarBekliyorMu: false,
    nitelikMevcut: '',
    nitelikPlanlanan: '',
    degisimSebebi: '',
    nitelikSurecBaslatildiMi: false,
    linkedAttributeChangeId: '',
    haritaMuhendisi: '',
    dosyaNo: '',
    olcumTarihi: '',
    kadastroBasvuruTarihi: '',
    kurum: 'Kadastro',
    assignedUserId: '',
    notes: '',
  })

  const update = (key: string, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }))

  useEffect(() => {
    if (!editId) {
      setLoading(false)
      return
    }
    fetch(`/api/tapu/kadastro/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        const toDate = (x: unknown) => (x ? new Date(String(x)).toISOString().slice(0, 10) : '')
        setForm({
          propertyId: d.propertyId ?? '',
          islemTuru: d.islemTuru ?? 'DIGER',
          status: d.status ?? 'DRAFT',
          malikCariId: d.malikCariId ?? '',
          il: d.il ?? '',
          ilce: d.ilce ?? '',
          mahalle: d.mahalle ?? '',
          ada: d.ada ?? '',
          parsel: d.parsel ?? '',
          yuzolcumu: d.yuzolcumu != null ? String(d.yuzolcumu) : '',
          mevcutNitelik: d.mevcutNitelik ?? '',
          tapuTuru: d.tapuTuru ?? '',
          yoluVarMi: d.yoluVarMi ?? true,
          yolaCephesi: d.yolaCephesi != null ? String(d.yolaCephesi) : '',
          kadastroYolDurumuAciklama: d.kadastroYolDurumuAciklama ?? '',
          fiiliYolVarMi: d.fiiliYolVarMi ?? true,
          yolAcilmasiGerekliMi: d.yolAcilmasiGerekliMi ?? false,
          yolaTerkGerekiyorMu: d.yolaTerkGerekiyorMu ?? false,
          imarVarMi: d.imarVarMi ?? false,
          imarTuru: d.imarTuru ?? '',
          taks: d.taks != null ? String(d.taks) : '',
          kaks: d.kaks != null ? String(d.kaks) : '',
          katIzni: d.katIzni != null ? String(d.katIzni) : '',
          emsal: d.emsal != null ? String(d.emsal) : '',
          belediyeOnayTarihi: toDate(d.belediyeOnayTarihi),
          imarBekliyorMu: d.imarBekliyorMu ?? false,
          nitelikMevcut: d.nitelikMevcut ?? '',
          nitelikPlanlanan: d.nitelikPlanlanan ?? '',
          degisimSebebi: d.degisimSebebi ?? '',
          nitelikSurecBaslatildiMi: d.nitelikSurecBaslatildiMi ?? false,
          linkedAttributeChangeId: d.linkedAttributeChangeId ?? '',
          haritaMuhendisi: d.haritaMuhendisi ?? '',
          dosyaNo: d.dosyaNo ?? '',
          olcumTarihi: toDate(d.olcumTarihi),
          kadastroBasvuruTarihi: toDate(d.kadastroBasvuruTarihi),
          kurum: d.kurum ?? 'Kadastro',
          assignedUserId: d.assignedUserId ?? '',
          notes: d.notes ?? '',
        })
      })
      .catch(() => toast.error('Kayıt yüklenemedi'))
      .finally(() => setLoading(false))
  }, [editId])

  const onPropertyPick = (propertyId: string) => {
    update('propertyId', propertyId)
    const p = properties.find((x) => x.id === propertyId)
    if (!p) return
    setForm((f) => ({
      ...f,
      propertyId,
      il: f.il || p.city || '',
      ilce: f.ilce || p.district || '',
      mahalle: f.mahalle || p.neighborhood || '',
    }))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId) return toast.error('Taşınmaz seçiniz')
    setSaving(true)
    const payload = {
      ...form,
      malikCariId: form.malikCariId || null,
      yuzolcumu: form.yuzolcumu || null,
      yolaCephesi: form.yolaCephesi || null,
      taks: form.taks || null,
      kaks: form.kaks || null,
      katIzni: form.katIzni || null,
      emsal: form.emsal || null,
      belediyeOnayTarihi: form.belediyeOnayTarihi || null,
      olcumTarihi: form.olcumTarihi || null,
      kadastroBasvuruTarihi: form.kadastroBasvuruTarihi || null,
      linkedAttributeChangeId: form.linkedAttributeChangeId || null,
      assignedUserId: form.assignedUserId || null,
      notes: form.notes || null,
    }
    const url = editId ? `/api/tapu/kadastro/${editId}` : '/api/tapu/kadastro'
    const method = editId ? 'PATCH' : 'POST'
    fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success(editId ? 'Güncellendi' : 'Kadastro kaydı oluşturuldu')
        onSuccess()
      })
      .catch((err) => toast.error(err?.message || 'Kayıt kaydedilemedi'))
      .finally(() => setSaving(false))
  }

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <h6 className="text-muted mb-2">Temel Bilgiler</h6>
      <Row className="g-2 mb-3">
        <Col xs={12} md={6}><Form.Label>Taşınmaz *</Form.Label><Form.Select value={form.propertyId} onChange={(e) => onPropertyPick(e.target.value)} required><option value="">Seçiniz</option>{properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</Form.Select></Col>
        <Col xs={12} md={3}><Form.Label>İşlem türü</Form.Label><Form.Select value={form.islemTuru} onChange={(e) => update('islemTuru', e.target.value)}>{Object.entries(ISLEM_TURU_OPTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
        <Col xs={12} md={3}><Form.Label>Süreç durumu</Form.Label><Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>{Object.entries(STATUS_OPTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Form.Select></Col>
        <Col xs={12} md={4}><Form.Label>Malik (Cari)</Form.Label><Form.Select value={form.malikCariId} onChange={(e) => update('malikCariId', e.target.value)}><option value="">Seçiniz</option>{caris.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Form.Select></Col>
        <Col xs={12} md={2}><Form.Label>İl</Form.Label><Form.Control value={form.il} onChange={(e) => update('il', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>İlçe</Form.Label><Form.Control value={form.ilce} onChange={(e) => update('ilce', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>Mahalle</Form.Label><Form.Control value={form.mahalle} onChange={(e) => update('mahalle', e.target.value)} /></Col>
        <Col xs={6} md={1}><Form.Label>Ada</Form.Label><Form.Control value={form.ada} onChange={(e) => update('ada', e.target.value)} /></Col>
        <Col xs={6} md={1}><Form.Label>Parsel</Form.Label><Form.Control value={form.parsel} onChange={(e) => update('parsel', e.target.value)} /></Col>
        <Col xs={6} md={2}><Form.Label>Yüzölçümü (m²)</Form.Label><Form.Control type="number" step="0.01" value={form.yuzolcumu} onChange={(e) => update('yuzolcumu', e.target.value)} /></Col>
        <Col xs={6} md={2}><Form.Label>Mevcut Nitelik</Form.Label><Form.Control value={form.mevcutNitelik} onChange={(e) => update('mevcutNitelik', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>Tapu Türü</Form.Label><Form.Control value={form.tapuTuru} onChange={(e) => update('tapuTuru', e.target.value)} placeholder="irtifak / mülkiyet / hisseli" /></Col>
      </Row>

      <h6 className="text-muted mb-2">Yol Durumu</h6>
      <Row className="g-2 mb-3">
        <Col xs={6} md={2}><Form.Check label="Yolu var mı?" checked={form.yoluVarMi} onChange={(e) => update('yoluVarMi', e.target.checked)} /></Col>
        <Col xs={6} md={2}><Form.Check label="Fiili yol var mı?" checked={form.fiiliYolVarMi} onChange={(e) => update('fiiliYolVarMi', e.target.checked)} /></Col>
        <Col xs={6} md={3}><Form.Check label="Yol açılması gerekli mi?" checked={form.yolAcilmasiGerekliMi} onChange={(e) => update('yolAcilmasiGerekliMi', e.target.checked)} /></Col>
        <Col xs={6} md={3}><Form.Check label="Yola terk gerekiyor mu?" checked={form.yolaTerkGerekiyorMu} onChange={(e) => update('yolaTerkGerekiyorMu', e.target.checked)} /></Col>
        <Col xs={12} md={2}><Form.Label>Yola cephesi (m)</Form.Label><Form.Control type="number" step="0.01" value={form.yolaCephesi} onChange={(e) => update('yolaCephesi', e.target.value)} /></Col>
        <Col xs={12}><Form.Label>Yol durumu açıklama</Form.Label><Form.Control as="textarea" rows={2} value={form.kadastroYolDurumuAciklama} onChange={(e) => update('kadastroYolDurumuAciklama', e.target.value)} /></Col>
      </Row>

      <h6 className="text-muted mb-2">İmar + Nitelik Değişim</h6>
      <Row className="g-2 mb-3">
        <Col xs={6} md={2}><Form.Check label="İmar var mı?" checked={form.imarVarMi} onChange={(e) => update('imarVarMi', e.target.checked)} /></Col>
        <Col xs={6} md={2}><Form.Check label="İmar bekliyor mu?" checked={form.imarBekliyorMu} onChange={(e) => update('imarBekliyorMu', e.target.checked)} /></Col>
        <Col xs={12} md={2}><Form.Label>İmar Türü</Form.Label><Form.Control value={form.imarTuru} onChange={(e) => update('imarTuru', e.target.value)} placeholder="Konut / Ticari..." /></Col>
        <Col xs={6} md={2}><Form.Label>TAKS</Form.Label><Form.Control type="number" step="0.0001" value={form.taks} onChange={(e) => update('taks', e.target.value)} /></Col>
        <Col xs={6} md={2}><Form.Label>KAKS</Form.Label><Form.Control type="number" step="0.0001" value={form.kaks} onChange={(e) => update('kaks', e.target.value)} /></Col>
        <Col xs={6} md={1}><Form.Label>Kat İzni</Form.Label><Form.Control type="number" value={form.katIzni} onChange={(e) => update('katIzni', e.target.value)} /></Col>
        <Col xs={6} md={1}><Form.Label>Emsal</Form.Label><Form.Control type="number" step="0.0001" value={form.emsal} onChange={(e) => update('emsal', e.target.value)} /></Col>
        <Col xs={12} md={3}><Form.Label>Belediye onay tarihi</Form.Label><Form.Control type="date" value={form.belediyeOnayTarihi} onChange={(e) => update('belediyeOnayTarihi', e.target.value)} /></Col>
        <Col xs={12} md={3}><Form.Label>Mevcut nitelik</Form.Label><Form.Control value={form.nitelikMevcut} onChange={(e) => update('nitelikMevcut', e.target.value)} /></Col>
        <Col xs={12} md={3}><Form.Label>Planlanan nitelik</Form.Label><Form.Control value={form.nitelikPlanlanan} onChange={(e) => update('nitelikPlanlanan', e.target.value)} /></Col>
        <Col xs={12} md={3}><Form.Check className="mt-4" label="Nitelik süreci başlatıldı mı?" checked={form.nitelikSurecBaslatildiMi} onChange={(e) => update('nitelikSurecBaslatildiMi', e.target.checked)} /></Col>
        <Col xs={12} md={6}><Form.Label>Değişim sebebi</Form.Label><Form.Control as="textarea" rows={2} value={form.degisimSebebi} onChange={(e) => update('degisimSebebi', e.target.value)} /></Col>
        <Col xs={12} md={6}><Form.Label>Bağlı nitelik değişikliği kaydı (ID)</Form.Label><Form.Control value={form.linkedAttributeChangeId} onChange={(e) => update('linkedAttributeChangeId', e.target.value)} /></Col>
      </Row>

      <h6 className="text-muted mb-2">Teknik Süreç</h6>
      <Row className="g-2 mb-3">
        <Col xs={12} md={3}><Form.Label>Harita Mühendisi</Form.Label><Form.Control value={form.haritaMuhendisi} onChange={(e) => update('haritaMuhendisi', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>Dosya No</Form.Label><Form.Control value={form.dosyaNo} onChange={(e) => update('dosyaNo', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>Ölçüm Tarihi</Form.Label><Form.Control type="date" value={form.olcumTarihi} onChange={(e) => update('olcumTarihi', e.target.value)} /></Col>
        <Col xs={12} md={3}><Form.Label>Kadastro Başvuru Tarihi</Form.Label><Form.Control type="date" value={form.kadastroBasvuruTarihi} onChange={(e) => update('kadastroBasvuruTarihi', e.target.value)} /></Col>
        <Col xs={12} md={2}><Form.Label>Kurum</Form.Label><Form.Control value={form.kurum} onChange={(e) => update('kurum', e.target.value)} /></Col>
        <Col xs={12} md={6}><Form.Label>Sorumlu Personel</Form.Label><Form.Select value={form.assignedUserId} onChange={(e) => update('assignedUserId', e.target.value)}><option value="">Seçiniz</option>{users.map((u) => <option key={u.id} value={u.id}>{[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}</option>)}</Form.Select></Col>
        <Col xs={12}><Form.Label>Notlar</Form.Label><Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} /></Col>
      </Row>

      <div className="d-flex justify-content-end gap-2">
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
