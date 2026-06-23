'use client'

import { useState } from 'react'
import { Alert, Button, Card, CardBody, CardHeader, Col, Form, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import type { WhatsappSettings } from './types'

type Props = {
  settings: WhatsappSettings | null
  onSent: () => void
}

export default function TestSendPanel({ settings, onSent }: Props) {
  const [toPhone, setToPhone] = useState('')
  const [templateName, setTemplateName] = useState('jaspers_market_order_confirmation_v1')
  const [languageCode, setLanguageCode] = useState('en_US')
  const [bodyParamsText, setBodyParamsText] = useState('John Doe\n123456\nJun 2, 2026')
  const [sending, setSending] = useState(false)
  const [lastResult, setLastResult] = useState<{ ok: boolean; text: string } | null>(null)

  const configReady = Boolean(settings?.hasAccessToken && settings?.phoneNumberId)

  const send = async () => {
    if (toPhone.replace(/\D/g, '').length < 10) return toast.info('Geçerli bir WhatsApp numarası girin')
    if (!templateName.trim()) return toast.info('Template adı zorunlu')

    const bodyParams = bodyParamsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)

    setSending(true)
    setLastResult(null)
    try {
      const res = await fetch('/api/whatsapp/test-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toPhone, templateName, languageCode, bodyParams }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; messageId?: string; detail?: unknown }
      if (!res.ok) {
        setLastResult({ ok: false, text: data.error || 'Gönderilemedi' })
        toast.error(data.error || 'Gönderilemedi')
        return
      }
      setLastResult({ ok: true, text: `Gönderildi. Message ID: ${data.messageId || '-'}` })
      toast.success('Test mesajı gönderildi')
      onSent()
    } finally {
      setSending(false)
    }
  }

  return (
    <Row className="g-3">
      <Col xl={7}>
        <Card>
          <CardHeader className="fw-semibold">Hızlı Test (Tekli Template)</CardHeader>
          <CardBody>
            <Alert variant="info" className="py-2 small">
              Carousel olmayan, gövde değişkenli standart template&apos;leri (ör. Meta&apos;nın test template&apos;i) doğrudan
              göndererek bağlantıyı test edebilirsiniz.
            </Alert>
            {!configReady && (
              <Alert variant="warning" className="py-2">
                API bilgileri eksik. <b>Ayarlar</b> sekmesini kontrol edin.
              </Alert>
            )}
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Müşteri WhatsApp Numarası</Form.Label>
                <Form.Control placeholder="905321234567" value={toPhone} onChange={(e) => setToPhone(e.target.value)} />
              </Col>
              <Col md={6}>
                <Form.Label>Template Adı</Form.Label>
                <Form.Control value={templateName} onChange={(e) => setTemplateName(e.target.value)} />
              </Col>
              <Col md={4}>
                <Form.Label>Dil Kodu</Form.Label>
                <Form.Control value={languageCode} onChange={(e) => setLanguageCode(e.target.value)} />
              </Col>
              <Col md={12}>
                <Form.Label>Gövde Değişkenleri (her satır bir değişken)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={bodyParamsText}
                  onChange={(e) => setBodyParamsText(e.target.value)}
                />
                <Form.Text className="text-muted">
                  Template&apos;teki {'{{1}}, {{2}}, {{3}}'} sırasına göre.
                </Form.Text>
              </Col>
              <Col md={12}>
                <Button disabled={sending || !configReady} onClick={send}>
                  {sending ? 'Gönderiliyor...' : 'Test Gönder'}
                </Button>
              </Col>
            </Row>
            {lastResult && (
              <Alert variant={lastResult.ok ? 'success' : 'danger'} className="mt-3 mb-0 py-2 small">
                {lastResult.text}
              </Alert>
            )}
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}
