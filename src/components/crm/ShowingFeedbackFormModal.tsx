'use client'

import { useState } from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { formatTrIntegerInput } from '@/lib/tr-number-input'

export const SHOWING_FEEDBACK_CHANGED = 'showing-feedback:changed'

export type ShowingFeedbackRow = {
  id: string
  propertyId: string
  showingDate: string
  visitorName: string
  visitorPhone: string
  comments: string
  weaknesses: string
  offerPrice: number | null
  offerCurrency: string
  createdAt: string
  advisorName: string
  createdById: string | null
  property: { id: string; title: string; price: number | null; currency: string; district: string | null; city: string | null }
}

type Props = {
  show: boolean
  onHide: () => void
  propertyId: string
  defaultCurrency?: string | null
  editing?: ShowingFeedbackRow | null
}

const today = () => new Date().toISOString().slice(0, 10)

function initial(editing?: ShowingFeedbackRow | null, currency?: string | null) {
  return {
    showingDate: editing ? editing.showingDate.slice(0, 10) : today(),
    visitorName: editing?.visitorName ?? '',
    visitorPhone: editing?.visitorPhone ?? '',
    comments: editing?.comments ?? '',
    weaknesses: editing?.weaknesses ?? '',
    offerPrice: editing?.offerPrice != null ? Math.round(editing.offerPrice).toLocaleString('tr-TR') : '',
    offerCurrency: editing?.offerCurrency ?? (currency && ['TRY', 'USD', 'EUR', 'GBP'].includes(currency) ? currency : 'TRY'),
  }
}

/** Müşterinin elle doldurduğu A4 formu sisteme işleme / düzenleme. */
export default function ShowingFeedbackFormModal({ show, onHide, propertyId, defaultCurrency, editing }: Props) {
  const [form, setForm] = useState(() => initial(editing, defaultCurrency))
  const [saving, setSaving] = useState(false)
  // Form, çağıran taraf `key` değiştirdiğinde (her açılışta) sıfırlanır.

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [key]: key === 'offerPrice' ? formatTrIntegerInput(e.target.value) : e.target.value }))

  const save = async () => {
    setSaving(true)
    try {
      const res = await fetch(editing ? `/api/showing-feedbacks/${editing.id}` : `/api/properties/${encodeURIComponent(propertyId)}/showing-feedbacks`, {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((data as { error?: string }).error || 'Kaydedilemedi')
      toast.success(editing ? 'Değerlendirme güncellendi' : 'Değerlendirme kaydedildi')
      window.dispatchEvent(new Event(SHOWING_FEEDBACK_CHANGED))
      onHide()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal show={show} onHide={() => !saving && onHide()} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title as="h5">{editing ? 'Değerlendirmeyi Düzenle' : 'Gösterim Değerlendirmesi Gir'}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p className="text-muted small mb-3">Müşterinin gösterimde doldurduğu A4 formdaki bilgileri girin. Boş alanlar kaydedilmez.</p>
        <Row className="g-3">
          <Col md={4}>
            <Form.Label>Gösterim tarihi</Form.Label>
            <Form.Control type="date" value={form.showingDate} onChange={set('showingDate')} max={today()} />
          </Col>
          <Col md={4}>
            <Form.Label>Ad soyad</Form.Label>
            <Form.Control value={form.visitorName} onChange={set('visitorName')} maxLength={120} />
          </Col>
          <Col md={4}>
            <Form.Label>Telefon</Form.Label>
            <Form.Control value={form.visitorPhone} onChange={set('visitorPhone')} maxLength={40} inputMode="tel" />
          </Col>
          <Col md={12}>
            <Form.Label>Müşteri yorumları</Form.Label>
            <Form.Control as="textarea" rows={3} value={form.comments} onChange={set('comments')} maxLength={3000} />
          </Col>
          <Col md={12}>
            <Form.Label>Eksik / olumsuz yönler</Form.Label>
            <Form.Control as="textarea" rows={3} value={form.weaknesses} onChange={set('weaknesses')} maxLength={3000} />
          </Col>
          <Col md={6}>
            <Form.Label>Teklif fiyatı</Form.Label>
            <div className="input-group">
              <Form.Control value={form.offerPrice} onChange={set('offerPrice')} inputMode="numeric" placeholder="Teklif yoksa boş bırakın" />
              <Form.Select style={{ maxWidth: 90 }} value={form.offerCurrency} onChange={set('offerCurrency')}>
                {[
                  ['TRY', 'TL'],
                  ['USD', 'USD'],
                  ['EUR', 'EUR'],
                  ['GBP', 'GBP'],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Form.Select>
            </div>
          </Col>
        </Row>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="light" disabled={saving} onClick={onHide}>
          Vazgeç
        </Button>
        <Button variant="primary" disabled={saving} onClick={save}>
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
