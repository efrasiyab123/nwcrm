'use client'

import { useState } from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { formatTrIntegerInput } from '@/lib/tr-number-input'
import { EXCHANGE_TYPES, PAYMENT_METHODS, PURCHASE_TIMELINES } from '@/lib/showing-feedback'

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
  paymentMethods: string[]
  downPayment: number | null
  termMonths: number | null
  monthlyInstallment: number | null
  purchaseTimeline: string
  exchangeType: string
  exchangeDetails: string
  exchangeValue: number | null
  notes: string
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
const money = (n: number | null | undefined) => (n != null ? Math.round(n).toLocaleString('tr-TR') : '')
const MONEY_KEYS = ['offerPrice', 'downPayment', 'monthlyInstallment', 'exchangeValue']

function initial(editing?: ShowingFeedbackRow | null, currency?: string | null) {
  return {
    showingDate: editing ? editing.showingDate.slice(0, 10) : today(),
    visitorName: editing?.visitorName ?? '',
    visitorPhone: editing?.visitorPhone ?? '',
    comments: editing?.comments ?? '',
    weaknesses: editing?.weaknesses ?? '',
    offerPrice: money(editing?.offerPrice),
    offerCurrency: editing?.offerCurrency ?? (currency && ['TRY', 'USD', 'EUR', 'GBP'].includes(currency) ? currency : 'TRY'),
    paymentMethods: editing?.paymentMethods ?? ([] as string[]),
    downPayment: money(editing?.downPayment),
    termMonths: editing?.termMonths != null ? String(editing.termMonths) : '',
    monthlyInstallment: money(editing?.monthlyInstallment),
    purchaseTimeline: editing?.purchaseTimeline ?? '',
    exchangeType: editing?.exchangeType ?? '',
    exchangeDetails: editing?.exchangeDetails ?? '',
    exchangeValue: money(editing?.exchangeValue),
    notes: editing?.notes ?? '',
  }
}

/** Müşterinin elle doldurduğu A4 formu sisteme işleme / düzenleme. */
export default function ShowingFeedbackFormModal({ show, onHide, propertyId, defaultCurrency, editing }: Props) {
  const [form, setForm] = useState(() => initial(editing, defaultCurrency))
  const [saving, setSaving] = useState(false)
  // Form, çağıran taraf `key` değiştirdiğinde (her açılışta) sıfırlanır.

  type TextKey = Exclude<keyof typeof form, 'paymentMethods'>
  const set = (key: TextKey) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({
      ...f,
      [key]: MONEY_KEYS.includes(key) ? formatTrIntegerInput(e.target.value) : key === 'termMonths' ? e.target.value.replace(/\D/g, '').slice(0, 3) : e.target.value,
    }))
  const toggleMethod = (m: string) =>
    setForm((f) => ({ ...f, paymentMethods: f.paymentMethods.includes(m) ? f.paymentMethods.filter((x) => x !== m) : [...f.paymentMethods, m] }))
  const cur = form.offerCurrency === 'TRY' ? 'TL' : form.offerCurrency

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
          <Col md={6}>
            <Form.Label>Satın alma zamanı</Form.Label>
            <Form.Select value={form.purchaseTimeline} onChange={set('purchaseTimeline')}>
              <option value="">Belirtilmedi</option>
              {PURCHASE_TIMELINES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Form.Select>
          </Col>
        </Row>

        <h6 className="mt-4 mb-2 text-primary">Arka sayfa: ödeme, vade ve takas</h6>
        <Row className="g-3">
          <Col md={12}>
            <Form.Label className="d-block">Ödeme şekli</Form.Label>
            {PAYMENT_METHODS.map(([v, l]) => (
              <Form.Check inline key={v} id={`pm-${v}`} type="checkbox" label={l} checked={form.paymentMethods.includes(v)} onChange={() => toggleMethod(v)} />
            ))}
          </Col>
          <Col md={4}>
            <Form.Label>Peşinat ({cur})</Form.Label>
            <Form.Control value={form.downPayment} onChange={set('downPayment')} inputMode="numeric" />
          </Col>
          <Col md={4}>
            <Form.Label>Vade (ay)</Form.Label>
            <Form.Control value={form.termMonths} onChange={set('termMonths')} inputMode="numeric" placeholder="ör. 12" />
          </Col>
          <Col md={4}>
            <Form.Label>Aylık taksit ({cur})</Form.Label>
            <Form.Control value={form.monthlyInstallment} onChange={set('monthlyInstallment')} inputMode="numeric" />
          </Col>
          <Col md={6}>
            <Form.Label>Takas edilecek</Form.Label>
            <Form.Select value={form.exchangeType} onChange={set('exchangeType')}>
              <option value="">Takas yok</option>
              {EXCHANGE_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col md={6}>
            <Form.Label>Takas değeri ({cur}, müşteri beyanı)</Form.Label>
            <Form.Control value={form.exchangeValue} onChange={set('exchangeValue')} inputMode="numeric" />
          </Col>
          <Col md={12}>
            <Form.Label>Takas detayları</Form.Label>
            <Form.Control
              as="textarea"
              rows={2}
              value={form.exchangeDetails}
              onChange={set('exchangeDetails')}
              maxLength={3000}
              placeholder="Konum, m², oda / araç marka-model-yıl-km, tapu ve borç durumu"
            />
          </Col>
          <Col md={12}>
            <Form.Label>Notlar</Form.Label>
            <Form.Control as="textarea" rows={2} value={form.notes} onChange={set('notes')} maxLength={3000} />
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
