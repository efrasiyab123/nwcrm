'use client'

import { ChangeEvent, useMemo, useState } from 'react'
import { Button, Card, CardBody, CardHeader, CardTitle, Col, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Person = {
  id: string
  adSoyad: string
  telefon: string
  email: string
}

type Property = {
  id: string
  title: string
  city: string | null
  district: string | null
  status: string
  price: number | null
  currency: string
  deletedAt: Date | null
}

type RecordRow = {
  id: string
  complaintTitle: string
  complaintText: string
  complaintPhotos: string[] | null
  complaintDocuments: string[] | null
  priority?: string | null
  adminTimeline?: Array<{ at: string; text: string }> | null
  status: string
  soldAt: Date | null
  internalNote: string | null
  createdAt: Date
  customer: Person
  owner: Person | null
  property: Property | null
}

const statusOptions = ['Açık', 'İnceleniyor', 'Çözüldü', 'Kapalı']
const priorityOptions = ['Düşük', 'Orta', 'Yüksek', 'Acil']

const normalizeList = (value: unknown): string[] => {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => typeof item === 'string' && item.trim())
    .map((item) => {
      const url = item.trim()
      if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) return url
      return `/uploads/${url}`
    })
}

const normalizeTimeline = (value: unknown, createdAt: Date | string): Array<{ at: string; text: string }> => {
  if (!Array.isArray(value)) {
    return [
      {
        at: new Date(createdAt).toISOString(),
        text: 'Şikayet oluşturuldu',
      },
    ]
  }
  const parsed = value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const entry = item as Record<string, unknown>
      const at = typeof entry.at === 'string' ? entry.at : null
      const text = typeof entry.text === 'string' ? entry.text : null
      if (!at || !text) return null
      return { at, text }
    })
    .filter((item): item is { at: string; text: string } => !!item)
  if (parsed.length > 0) return parsed
  return [
    {
      at: new Date(createdAt).toISOString(),
      text: 'Şikayet oluşturuldu',
    },
  ]
}

export default function AfterSalesDetailView({ record }: { record: RecordRow }) {
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState(record.status || 'Açık')
  const [priority, setPriority] = useState(record.priority || 'Orta')
  const [internalNote, setInternalNote] = useState(record.internalNote || '')
  const [timelineNote, setTimelineNote] = useState('')
  const [photos, setPhotos] = useState<string[]>(normalizeList(record.complaintPhotos))
  const [documents, setDocuments] = useState<string[]>(normalizeList(record.complaintDocuments))
  const [timeline, setTimeline] = useState<Array<{ at: string; text: string }>>(
    normalizeTimeline(record.adminTimeline, record.createdAt),
  )
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  const locationText = useMemo(() => {
    if (!record.property) return '—'
    const place = [record.property.city, record.property.district].filter(Boolean).join('/')
    return `${record.property.title}${place ? ` - ${place}` : ''}${record.property.deletedAt ? ' [Silinmiş ilan]' : ''}`
  }, [record.property])

  const uploadFile = async (file: File, type: 'image' | 'document') => {
    const formData = new FormData()
    formData.append('files', file)
    const res = await fetch('/api/upload', { method: 'POST', body: formData })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Dosya yüklenemedi')
    }
    const firstFile = (json as { files?: Array<{ url?: string; name?: string }> }).files?.[0]
    const url = firstFile?.url ? firstFile.url : firstFile?.name ? `/uploads/${firstFile.name}` : ''
    if (!url) throw new Error('Yüklenen dosya yolu alınamadı')
    if (type === 'image') setPhotos((prev) => [...prev, url])
    else setDocuments((prev) => [...prev, url])
  }

  const onUpload = async (ev: ChangeEvent<HTMLInputElement>, type: 'image' | 'document') => {
    const file = ev.target.files?.[0]
    if (!file) return
    try {
      await uploadFile(file, type)
      toast.success(type === 'image' ? 'Fotoğraf yüklendi' : 'Belge yüklendi')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Yükleme hatası')
    } finally {
      ev.currentTarget.value = ''
    }
  }

  const removeAt = (list: 'photos' | 'documents', index: number) => {
    if (list === 'photos') setPhotos((prev) => prev.filter((_, i) => i !== index))
    else setDocuments((prev) => prev.filter((_, i) => i !== index))
  }

  const patchRecord = async (payload: Record<string, unknown>, successMessage: string) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/after-sales/${record.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        toast.error((json as { error?: string }).error || 'Kaydedilemedi')
        return
      }
      const updatedRecord = (json as { record?: RecordRow }).record
      if (updatedRecord) {
        setTimeline(normalizeTimeline(updatedRecord.adminTimeline, updatedRecord.createdAt))
      }
      toast.success(successMessage)
    } catch {
      toast.error('Kayıt güncelleme hatası')
    } finally {
      setSaving(false)
    }
  }

  const save = async () => {
    await patchRecord(
      {
        status,
        priority,
        internalNote,
        complaintPhotos: photos,
        complaintDocuments: documents,
      },
      'Detaylar güncellendi',
    )
  }

  const addTimelineNote = async () => {
    if (!timelineNote.trim()) {
      toast.error('Timeline notu boş olamaz')
      return
    }
    await patchRecord({ timelineNote: timelineNote.trim() }, 'Timeline notu eklendi')
    setTimelineNote('')
  }

  const closeRecord = async () => {
    setStatus('Kapalı')
    await patchRecord({ status: 'Kapalı', timelineNote: 'Kayıt kapatıldı' }, 'Kayıt kapatıldı')
  }

  const reopenRecord = async () => {
    setStatus('Açık')
    await patchRecord({ status: 'Açık', timelineNote: 'Kayıt yeniden açıldı' }, 'Kayıt tekrar açıldı')
  }

  return (
    <Row>
      <Col xl={8}>
        <Card>
          <CardHeader>
            <CardTitle as="h4" className="mb-0">
              {record.complaintTitle}
            </CardTitle>
          </CardHeader>
          <CardBody>
            <p className="mb-2">
              <strong>Şikayet:</strong> {record.complaintText}
            </p>
            <p className="mb-2">
              <strong>Müşteri:</strong> {record.customer.adSoyad} ({record.customer.telefon})
            </p>
            <p className="mb-2">
              <strong>Malik:</strong> {record.owner?.adSoyad ?? '—'}
            </p>
            <p className="mb-0">
              <strong>Ev/İlan:</strong> {locationText}
            </p>
          </CardBody>
        </Card>
      </Col>
      <Col xl={4}>
        <Card>
          <CardHeader>
            <CardTitle as="h5" className="mb-0">
              Yönetim
            </CardTitle>
          </CardHeader>
          <CardBody>
            <label className="form-label">Durum</label>
            <select className="form-select mb-3" value={status} onChange={(e) => setStatus(e.target.value)}>
              {statusOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <label className="form-label">Aciliyet</label>
            <select className="form-select mb-3" value={priority} onChange={(e) => setPriority(e.target.value)}>
              {priorityOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <label className="form-label">İç Not</label>
            <textarea
              className="form-control mb-3"
              rows={4}
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Admin notu..."
            />

            <label className="form-label">Fotoğraf Yükle</label>
            <input className="form-control mb-3" type="file" accept="image/*" onChange={(e) => onUpload(e, 'image')} />

            <label className="form-label">Belge Yükle</label>
            <input className="form-control mb-3" type="file" onChange={(e) => onUpload(e, 'document')} />

            <Button onClick={save} disabled={saving}>
              {saving ? 'Kaydediliyor...' : 'Detayı Kaydet'}
            </Button>
            <div className="d-flex gap-2 mt-2">
              <Button variant="outline-danger" disabled={saving || status === 'Kapalı'} onClick={closeRecord}>
                Kapat
              </Button>
              <Button variant="outline-success" disabled={saving || status === 'Açık'} onClick={reopenRecord}>
                Yeniden Aç
              </Button>
            </div>
          </CardBody>
        </Card>
      </Col>

      <Col xl={12} className="mt-3">
        <Card>
          <CardHeader>
            <CardTitle as="h5" className="mb-0">
              Admin Timeline
            </CardTitle>
          </CardHeader>
          <CardBody>
            <div className="mb-3">
              <label className="form-label">Timeline Notu Ekle (Sadece Admin)</label>
              <textarea
                className="form-control mb-2"
                rows={2}
                placeholder="Örn: Müşteri ile 14:30'da görüşüldü, servis yönlendirildi."
                value={timelineNote}
                onChange={(e) => setTimelineNote(e.target.value)}
              />
              <Button size="sm" onClick={addTimelineNote} disabled={saving || !timelineNote.trim()}>
                Timeline'a Ekle
              </Button>
            </div>
            {timeline.length === 0 ? (
              <div className="text-muted">Timeline kaydı yok.</div>
            ) : (
              <div className="d-flex flex-column gap-2">
                {timeline.map((item, idx) => (
                  <div key={`${item.at}-${idx}`} className="border rounded p-2">
                    <div className="small text-muted">{new Date(item.at).toLocaleString('tr-TR')}</div>
                    <div>{item.text}</div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </Col>

      <Col xl={6} className="mt-3">
        <Card>
          <CardHeader>
            <CardTitle as="h5" className="mb-0">
              Fotoğraflar
            </CardTitle>
          </CardHeader>
          <CardBody>
            {photos.length === 0 ? (
              <div className="text-muted">Fotoğraf yok.</div>
            ) : (
              <div className="d-flex flex-wrap gap-3">
                {photos.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="position-relative">
                    <button
                      type="button"
                      className="border-0 p-0 bg-transparent"
                      onClick={() => setPreviewImage(url)}
                      title="Büyüt"
                    >
                      <img
                        src={url}
                        alt="şikayet görseli"
                        style={{ width: 140, height: 100, objectFit: 'cover', borderRadius: 8, cursor: 'zoom-in' }}
                      />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger position-absolute top-0 end-0"
                      onClick={() => removeAt('photos', idx)}
                    >
                      x
                    </button>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      </Col>

      <Col xl={6} className="mt-3">
        <Card>
          <CardHeader>
            <CardTitle as="h5" className="mb-0">
              Belgeler
            </CardTitle>
          </CardHeader>
          <CardBody>
            {documents.length === 0 ? (
              <div className="text-muted">Belge yok.</div>
            ) : (
              <ul className="list-unstyled mb-0">
                {documents.map((url, idx) => (
                  <li key={`${url}-${idx}`} className="d-flex align-items-center justify-content-between border rounded p-2 mb-2">
                    <a href={url} target="_blank" rel="noreferrer" className="text-truncate me-2">
                      {url.split('/').pop() || `belge-${idx + 1}`}
                    </a>
                    <div className="d-flex gap-1">
                      <a href={url} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-primary">
                        Görüntüle
                      </a>
                      <a href={url} download className="btn btn-sm btn-outline-success">
                        İndir
                      </a>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => removeAt('documents', idx)}>
                        Sil
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </Col>

      <Modal show={!!previewImage} onHide={() => setPreviewImage(null)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>Fotoğraf Önizleme</Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center">
          {previewImage ? (
            <img
              src={previewImage}
              alt="büyük görsel"
              style={{ maxWidth: '100%', maxHeight: '75vh', objectFit: 'contain', borderRadius: 8 }}
            />
          ) : null}
        </Modal.Body>
      </Modal>
    </Row>
  )
}

