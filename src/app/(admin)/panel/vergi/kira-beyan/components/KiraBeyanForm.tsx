'use client'

import { useState, useEffect } from 'react'
import { Form, Row, Col, Button } from 'react-bootstrap'
import { toast } from 'react-toastify'

const USUL_OPTIONS = [
  { value: 'GOTURU', label: 'Götürü usul' },
  { value: 'GERCek', label: 'Gerçek usul' },
]

const DURUM_OPTIONS = [
  { value: 'OLUSTURULDU', label: 'Oluşturuldu' },
  { value: 'ODENDI', label: 'Ödendi' },
  { value: 'GECIKMIS', label: 'Gecikmiş' },
]

const currentYear = new Date().getFullYear()

type KasaRow = { hareket: 'IN' | 'OUT'; tutar: string; tarih: string; aciklama: string }

type Props = {
  properties: { id: string; title: string }[]
  editId: string | null
  onSuccess: () => void
  onCancel: () => void
}

export default function KiraBeyanForm({ properties, editId, onSuccess, onCancel }: Props) {
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(!!editId)
  const [kasaRows, setKasaRows] = useState<KasaRow[]>([{ hareket: 'IN', tutar: '', tarih: new Date().toISOString().slice(0, 10), aciklama: '' }])
  const [form, setForm] = useState({
    propertyId: '',
    beyanYili: String(currentYear),
    usul: 'GOTURU',
    matrah: '',
    hesaplananVergi: '',
    tahakkukTarihi: '',
    odemeTarihi: '',
    durum: 'OLUSTURULDU',
    notes: '',
  })

  useEffect(() => {
    if (!editId) {
      setForm({
        propertyId: '',
        beyanYili: String(currentYear),
        usul: 'GOTURU',
        matrah: '',
        hesaplananVergi: '',
        tahakkukTarihi: '',
        odemeTarihi: '',
        durum: 'OLUSTURULDU',
        notes: '',
      })
      setKasaRows([{ hareket: 'IN', tutar: '', tarih: new Date().toISOString().slice(0, 10), aciklama: '' }])
      setLoading(false)
      return
    }
    setLoading(true)
    fetch(`/api/vergi/kira-beyan/${editId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        setForm({
          propertyId: d.propertyId ?? '',
          beyanYili: String(d.beyanYili ?? currentYear),
          usul: d.usul ?? 'GOTURU',
          matrah: d.matrah != null ? String(d.matrah) : '',
          hesaplananVergi: d.hesaplananVergi != null ? String(d.hesaplananVergi) : '',
          tahakkukTarihi: d.tahakkukTarihi ? new Date(d.tahakkukTarihi).toISOString().slice(0, 10) : '',
          odemeTarihi: d.odemeTarihi ? new Date(d.odemeTarihi).toISOString().slice(0, 10) : '',
          durum: d.durum ?? 'OLUSTURULDU',
          notes: d.notes ?? '',
        })
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false))
  }, [editId])

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.propertyId) { toast.warning('Taşınmaz seçin.'); return }
    if (!form.beyanYili) { toast.warning('Beyan yılı girin.'); return }
    const matrah = Number(form.matrah)
    const hesaplananVergi = Number(form.hesaplananVergi)
    if (editId) {
      setSaving(true)
      fetch(`/api/vergi/kira-beyan/${editId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matrah: matrah || 0,
          hesaplananVergi: hesaplananVergi ?? 0,
          tahakkukTarihi: form.tahakkukTarihi || null,
          odemeTarihi: form.odemeTarihi || null,
          durum: form.durum,
          notes: form.notes || null,
        }),
      })
        .then((r) => r.json())
        .then((d) => {
          if (d.error) throw new Error(d.error)
          toast.success('Güncellendi.')
          onSuccess()
        })
        .catch((e) => toast.error(e.message))
        .finally(() => setSaving(false))
      return
    }
    setSaving(true)
    fetch('/api/vergi/kira-beyan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        propertyId: form.propertyId,
        beyanYili: Number(form.beyanYili),
        usul: form.usul,
        matrah: matrah || 0,
        hesaplananVergi: hesaplananVergi ?? 0,
        tahakkukTarihi: form.tahakkukTarihi || undefined,
        odemeTarihi: form.odemeTarihi || undefined,
        durum: form.durum,
        notes: form.notes || undefined,
        kasaHareketleri: kasaRows
          .filter((k) => k.tutar !== '' && Number(k.tutar) > 0)
          .map((k) => ({ hareket: k.hareket, tutar: Number(k.tutar), tarih: k.tarih || undefined, aciklama: k.aciklama || undefined })),
      }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.error) throw new Error(d.error)
        toast.success('Kira geliri beyanı eklendi.')
        onSuccess()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  if (loading) return <p className="text-muted">Yükleniyor...</p>

  return (
    <Form onSubmit={handleSubmit}>
      <Row className="g-2">
        <Col md={12}>
          <Form.Group className="mb-2">
            <Form.Label>Taşınmaz *</Form.Label>
            <Form.Select
              value={form.propertyId}
              onChange={(e) => update('propertyId', e.target.value)}
              required
              disabled={!!editId}
            >
              <option value="">Seçiniz</option>
              {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Form.Select>
            {editId && <Form.Text className="text-muted">Düzenlemede taşınmaz değiştirilemez.</Form.Text>}
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Beyan yılı *</Form.Label>
            <Form.Control
              type="number"
              min={2000}
              max={2100}
              value={form.beyanYili}
              onChange={(e) => update('beyanYili', e.target.value)}
              required
              disabled={!!editId}
            />
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Usul *</Form.Label>
            <Form.Select value={form.usul} onChange={(e) => update('usul', e.target.value)} disabled={!!editId}>
              {USUL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={4}>
          <Form.Group className="mb-2">
            <Form.Label>Tahakkuk durumu</Form.Label>
            <Form.Select value={form.durum} onChange={(e) => update('durum', e.target.value)}>
              {DURUM_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Form.Select>
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Matrah (₺)</Form.Label>
            <Form.Control
              type="number"
              step={0.01}
              value={form.matrah}
              onChange={(e) => update('matrah', e.target.value)}
            />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Hesaplanan vergi (₺)</Form.Label>
            <Form.Control
              type="number"
              step={0.01}
              value={form.hesaplananVergi}
              onChange={(e) => update('hesaplananVergi', e.target.value)}
            />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Tahakkuk tarihi</Form.Label>
            <Form.Control
              type="date"
              value={form.tahakkukTarihi}
              onChange={(e) => update('tahakkukTarihi', e.target.value)}
            />
          </Form.Group>
        </Col>
        <Col md={6}>
          <Form.Group className="mb-2">
            <Form.Label>Ödeme tarihi</Form.Label>
            <Form.Control
              type="date"
              value={form.odemeTarihi}
              onChange={(e) => update('odemeTarihi', e.target.value)}
            />
          </Form.Group>
        </Col>
        <Col md={12}>
          <Form.Group className="mb-2">
            <Form.Label>Not</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.notes} onChange={(e) => update('notes', e.target.value)} />
          </Form.Group>
        </Col>
        {!editId && (
          <>
            <Col md={12}><hr className="my-2" /><h6 className="text-muted">Kasa (alındı/verildi)</h6></Col>
            <Col md={12}>
              <p className="small text-muted">Beyan ile aynı mantık: Gelen = alındı, Giden = verildi. İsteğe bağlı.</p>
              <Button type="button" variant="outline-primary" size="sm" className="mb-2" onClick={() => setKasaRows((k) => [...k, { hareket: 'IN', tutar: '', tarih: new Date().toISOString().slice(0, 10), aciklama: '' }])}>+ Kasa hareketi ekle</Button>
              {kasaRows.map((k, i) => (
                <Row key={i} className="g-2 align-items-end mb-2 border rounded p-2">
                  <Col xs="auto"><Button type="button" variant="outline-danger" size="sm" onClick={() => setKasaRows((r) => r.filter((_, j) => j !== i))}>×</Button></Col>
                  <Col md={2}>
                    <Form.Select value={k.hareket} onChange={(e) => setKasaRows((r) => r.map((row, j) => (j === i ? { ...row, hareket: e.target.value as 'IN' | 'OUT' } : row)))}>
                      <option value="IN">Gelen (alındı)</option>
                      <option value="OUT">Giden (verildi)</option>
                    </Form.Select>
                  </Col>
                  <Col md={2}><Form.Control type="number" step={0.01} placeholder="Tutar" value={k.tutar} onChange={(e) => setKasaRows((r) => r.map((row, j) => (j === i ? { ...row, tutar: e.target.value } : row)))} /></Col>
                  <Col md={2}><Form.Control type="date" value={k.tarih} onChange={(e) => setKasaRows((r) => r.map((row, j) => (j === i ? { ...row, tarih: e.target.value } : row)))} /></Col>
                  <Col md={4}><Form.Control type="text" placeholder="Açıklama" value={k.aciklama} onChange={(e) => setKasaRows((r) => r.map((row, j) => (j === i ? { ...row, aciklama: e.target.value } : row)))} /></Col>
                </Row>
              ))}
            </Col>
          </>
        )}
      </Row>
      <div className="d-flex gap-2 mt-2">
        <Button type="submit" variant="primary" disabled={saving}>{saving ? 'Kaydediliyor...' : 'Kaydet'}</Button>
        <Button type="button" variant="outline-secondary" onClick={onCancel}>İptal</Button>
      </div>
    </Form>
  )
}
