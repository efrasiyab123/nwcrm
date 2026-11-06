'use client'

import { useState } from 'react'
import { Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

type Props = { propertyId: string; defaultCurrency?: string | null }

const EMPTY = { visitorName: '', visitorPhone: '', comments: '', weaknesses: '', offerPrice: '', showingDate: '' }

/** İlan detayında sağ üstteki "Gösterim Yorum Belgesi" — formu doldurup A4 PDF üretir. */
export default function ShowingReportButton({ propertyId, defaultCurrency }: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [currency, setCurrency] = useState(defaultCurrency === 'TRY' || !defaultCurrency ? 'TL' : defaultCurrency)
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const generate = async (blank: boolean) => {
    // Pop-up engelleyiciye takılmamak için pencereyi tıklama anında açıyoruz.
    const win = window.open('', '_blank')
    setBusy(true)
    try {
      const showingDate = form.showingDate ? new Date(form.showingDate).toLocaleDateString('tr-TR') : ''
      const res = await fetch(`/api/properties/${encodeURIComponent(propertyId)}/showing-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(blank ? { showingDate } : { ...form, showingDate, offerCurrency: currency }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error((data as { error?: string }).error || 'Belge oluşturulamadı')
      }
      const url = URL.createObjectURL(await res.blob())
      if (win) win.location.href = url
      else window.location.href = url
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setOpen(false)
    } catch (e) {
      win?.close()
      toast.error(e instanceof Error ? e.message : 'Belge oluşturulamadı')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button variant="primary" className="flex-shrink-0" onClick={() => setOpen(true)}>
        <IconifyIcon icon="solar:document-text-broken" className="me-1" />
        Gösterim Yorum Belgesi
      </Button>
      <Modal show={open} onHide={() => !busy && setOpen(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title as="h5">Gösterim Yorum Belgesi</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p className="text-muted small mb-3">
            Başlık, adres, kat planı / ilan görseli, evin özellikleri ve web sitesi / video QR kodları ilandan otomatik alınır. Boş bıraktığınız
            alanlar elle doldurulmak üzere çizgili basılır.
          </p>
          <Row className="g-3">
            <Col md={6}>
              <Form.Label>Müşteri ad soyad</Form.Label>
              <Form.Control value={form.visitorName} onChange={set('visitorName')} maxLength={120} />
            </Col>
            <Col md={6}>
              <Form.Label>Telefon</Form.Label>
              <Form.Control value={form.visitorPhone} onChange={set('visitorPhone')} maxLength={40} inputMode="tel" />
            </Col>
            <Col md={12}>
              <Form.Label>Müşteri yorumları</Form.Label>
              <Form.Control as="textarea" rows={3} value={form.comments} onChange={set('comments')} maxLength={1500} />
            </Col>
            <Col md={12}>
              <Form.Label>Eksik / olumsuz yönler</Form.Label>
              <Form.Control as="textarea" rows={3} value={form.weaknesses} onChange={set('weaknesses')} maxLength={1500} />
            </Col>
            <Col md={6}>
              <Form.Label>Teklif fiyatı</Form.Label>
              <div className="input-group">
                <Form.Control value={form.offerPrice} onChange={set('offerPrice')} maxLength={40} inputMode="decimal" placeholder="Örn. 4.250.000" />
                <Form.Select style={{ maxWidth: 90 }} value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {['TL', 'USD', 'EUR', 'GBP'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Form.Select>
              </div>
            </Col>
            <Col md={6}>
              <Form.Label>Gösterim tarihi</Form.Label>
              <Form.Control type="date" value={form.showingDate} onChange={set('showingDate')} />
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer className="justify-content-between">
          <Button variant="outline-secondary" disabled={busy} onClick={() => generate(true)}>
            Boş form yazdır
          </Button>
          <Button variant="primary" disabled={busy} onClick={() => generate(false)}>
            {busy ? 'Hazırlanıyor…' : 'PDF oluştur'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
