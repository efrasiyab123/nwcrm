'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Taslak',
  REQUESTED: 'Talep açıldı',
  DOCS_PENDING: 'Evrak bekleniyor',
  SUBMITTED: 'Kuruma verildi',
  IN_PROGRESS: 'İncelemede',
  APPROVED: 'Onaylandı',
  COMPLETED: 'Tamamlandı',
  REJECTED: 'Reddedildi',
  CANCELLED: 'İptal',
}
const ISLEM_TURU_LABELS: Record<string, string> = {
  CINS_TASHIHI: 'Cins Tashihi',
  KAT_IRTIFAKI: 'Kat İrtifakı Kurulumu',
  KAT_MULKIYETI: 'Kat Mülkiyetine Geçiş',
  IFRAZ: 'İfraz',
  TEVHID: 'Tevhid',
  BAGIMSIZ_BOLUM: 'Bağımsız Bölüm Değişikliği',
  IMAR_DURUMU: 'İmar Durumu Değişikliği',
  ADRES_GUNCELLEME: 'Adres / Mahalle Güncelleme',
  DIGER: 'Diğer',
}
const DEGISEN_ALAN_OPTIONS = [
  { key: 'nitelik_cins', label: 'Nitelik / cins' },
  { key: 'parsel_ada', label: 'Parsel / ada' },
  { key: 'bagimsiz_bolum', label: 'Bağımsız bölüm sayısı' },
  { key: 'm2', label: 'm² (brüt/net)' },
  { key: 'kat', label: 'Kat bilgisi' },
  { key: 'tapu_turu', label: 'Tapu türü (irtifak/mülkiyet)' },
  { key: 'adres', label: 'Adres' },
  { key: 'diger', label: 'Diğer' },
]

type Props = {
  properties: { id: string; title: string }[]
  users: { id: string; firstName: string | null; lastName: string | null; email: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
}

export default function NitelikForm({ properties, users, editId, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [form, setForm] = useState({
    propertyId: '',
    islemTuru: 'DIGER',
    status: 'DRAFT',
    basvuruTarihi: '',
    hedefTamamlanmaTarihi: '',
    sonucTarihi: '',
    assignedUserId: '',
    notes: '',
    eskiNitelik: '',
    yeniNitelik: '',
    degisenAlanlar: [] as string[],
    kurum: '',
    dosyaNo: '',
    islemYapanKisi: '',
    takipLinki: '',
  })

  const update = (key: string, value: string | string[]) => setForm((f) => ({ ...f, [key]: value }))
  const toggleDegisen = (key: string) => {
    setForm((f) => ({
      ...f,
      degisenAlanlar: f.degisenAlanlar.includes(key) ? f.degisenAlanlar.filter((x) => x !== key) : [...f.degisenAlanlar, key],
    }))
  }

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        islemTuru: 'DIGER',
        status: 'DRAFT',
        basvuruTarihi: '',
        hedefTamamlanmaTarihi: '',
        sonucTarihi: '',
        assignedUserId: '',
        notes: '',
        eskiNitelik: '',
        yeniNitelik: '',
        degisenAlanlar: [],
        kurum: '',
        dosyaNo: '',
        islemYapanKisi: '',
        takipLinki: '',
      })
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/tapu/nitelik-degisiklik/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          islemTuru: d.islemTuru ?? 'DIGER',
          status: d.status ?? 'DRAFT',
          basvuruTarihi: d.basvuruTarihi ? new Date(d.basvuruTarihi).toISOString().slice(0, 10) : '',
          hedefTamamlanmaTarihi: d.hedefTamamlanmaTarihi ? new Date(d.hedefTamamlanmaTarihi).toISOString().slice(0, 10) : '',
          sonucTarihi: d.sonucTarihi ? new Date(d.sonucTarihi).toISOString().slice(0, 10) : '',
          assignedUserId: d.assignedUserId ?? '',
          notes: d.notes ?? '',
          eskiNitelik: d.eskiNitelik ?? '',
          yeniNitelik: d.yeniNitelik ?? '',
          degisenAlanlar: Array.isArray(d.degisenAlanlar) ? d.degisenAlanlar : [],
          kurum: d.kurum ?? '',
          dosyaNo: d.dosyaNo ?? '',
          islemYapanKisi: d.islemYapanKisi ?? '',
          takipLinki: d.takipLinki ?? '',
        })
      })
      .catch(() => toast.error('Kayıt yüklenemedi'))
      .finally(() => setLoading(false))
  }, [editId])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId) { toast.error('Taşınmaz seçiniz'); return }
    setSaving(true)
    const payload = {
      propertyId: form.propertyId,
      islemTuru: form.islemTuru,
      status: form.status,
      basvuruTarihi: form.basvuruTarihi || null,
      hedefTamamlanmaTarihi: form.hedefTamamlanmaTarihi || null,
      sonucTarihi: form.sonucTarihi || null,
      assignedUserId: form.assignedUserId || null,
      notes: form.notes || null,
      eskiNitelik: form.eskiNitelik || null,
      yeniNitelik: form.yeniNitelik || null,
      degisenAlanlar: form.degisenAlanlar.length ? form.degisenAlanlar : null,
      kurum: form.kurum || null,
      dosyaNo: form.dosyaNo || null,
      islemYapanKisi: form.islemYapanKisi || null,
      takipLinki: form.takipLinki || null,
    }
    const url = editId ? `/api/tapu/nitelik-degisiklik/${editId}` : '/api/tapu/nitelik-degisiklik'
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

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <h6 className="text-muted mb-2">Temel bilgiler</h6>
      <Row className="g-2 mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>Taşınmaz *</Form.Label>
            <Form.Select value={form.propertyId} onChange={(e) => update('propertyId', e.target.value)} required>
              <option value="">Seçiniz</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group>
            <Form.Label>İşlem türü</Form.Label>
            <Form.Select value={form.islemTuru} onChange={(e) => update('islemTuru', e.target.value)}>
              {Object.entries(ISLEM_TURU_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Form.Select>
            {form.islemTuru === 'IMAR_DURUMU' && <Form.Text className="text-muted">İmar belgesi yüklemeniz önerilir.</Form.Text>}
            {(form.islemTuru === 'KAT_IRTIFAKI' || form.islemTuru === 'KAT_MULKIYETI') && <Form.Text className="text-muted">Tapu yazışması ve mimari proje/ruhsat belgeleri yükleyin.</Form.Text>}
            {(form.islemTuru === 'IFRAZ' || form.islemTuru === 'TEVHID') && <Form.Text className="text-muted">Parsel/ada bilgilerini eski ve yeni nitelikte belirtin.</Form.Text>}
          </Form.Group>
        </Col>
        <Col md={3}>
          <Form.Group>
            <Form.Label>Durum</Form.Label>
            <Form.Select value={form.status} onChange={(e) => update('status', e.target.value)}>
              {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>
      <Row className="g-2 mb-3">
        <Col md={4}>
          <Form.Group>
            <Form.Label>Başvuru tarihi</Form.Label>
            <Form.Control type="date" value={form.basvuruTarihi} onChange={(e) => update('basvuruTarihi', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group>
            <Form.Label>Hedef tamamlanma tarihi</Form.Label>
            <Form.Control type="date" value={form.hedefTamamlanmaTarihi} onChange={(e) => update('hedefTamamlanmaTarihi', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group>
            <Form.Label>Sonuç tarihi</Form.Label>
            <Form.Control type="date" value={form.sonucTarihi} onChange={(e) => update('sonucTarihi', e.target.value)} />
          </Form.Group>
        </Col>
      </Row>
      <Row className="g-2 mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>Sorumlu personel</Form.Label>
            <Form.Select value={form.assignedUserId} onChange={(e) => update('assignedUserId', e.target.value)}>
              <option value="">Seçiniz</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                </option>
              ))}
            </Form.Select>
          </Form.Group>
        </Col>
      </Row>
      <Form.Group className="mb-3">
        <Form.Label>Açıklama / notlar</Form.Label>
        <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Notlar..." />
      </Form.Group>

      <h6 className="text-muted mb-2">Nitelik karşılaştırma (Eski → Yeni)</h6>
      <Form.Group className="mb-2">
        <Form.Label>Eski nitelik</Form.Label>
        <Form.Control as="textarea" rows={2} value={form.eskiNitelik} onChange={(e) => update('eskiNitelik', e.target.value)} placeholder="Eski nitelik özeti..." />
      </Form.Group>
      <Form.Group className="mb-2">
        <Form.Label>Yeni nitelik</Form.Label>
        <Form.Control as="textarea" rows={2} value={form.yeniNitelik} onChange={(e) => update('yeniNitelik', e.target.value)} placeholder="Yeni nitelik özeti..." />
      </Form.Group>
      <Form.Group className="mb-3">
        <Form.Label>Değişen alanlar</Form.Label>
        <div className="d-flex flex-wrap gap-3">
          {DEGISEN_ALAN_OPTIONS.map((o) => (
            <Form.Check
              key={o.key}
              type="checkbox"
              id={`degisen_${o.key}`}
              label={o.label}
              checked={form.degisenAlanlar.includes(o.key)}
              onChange={() => toggleDegisen(o.key)}
            />
          ))}
        </div>
      </Form.Group>

      <h6 className="text-muted mb-2">Kurum / dosya bilgileri</h6>
      <Row className="g-2 mb-3">
        <Col md={6}>
          <Form.Group>
            <Form.Label>Kurum</Form.Label>
            <Form.Control type="text" value={form.kurum} onChange={(e) => update('kurum', e.target.value)} placeholder="Tapu müdürlüğü, belediye, kadastro..." />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group>
            <Form.Label>Dosya / başvuru no</Form.Label>
            <Form.Control type="text" value={form.dosyaNo} onChange={(e) => update('dosyaNo', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group>
            <Form.Label>İşlem yapan kişi (vekil vb.)</Form.Label>
            <Form.Control type="text" value={form.islemYapanKisi} onChange={(e) => update('islemYapanKisi', e.target.value)} />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group>
            <Form.Label>Takip linki / referans</Form.Label>
            <Form.Control type="url" value={form.takipLinki} onChange={(e) => update('takipLinki', e.target.value)} placeholder="https://..." />
          </Form.Group>
        </Col>
      </Row>

      <div className="d-flex gap-2 justify-content-end">
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
      </div>
    </Form>
  )
}
