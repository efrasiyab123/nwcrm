'use client'

import { useEffect, useState } from 'react'
import { Alert, Button, Card, CardBody, CardHeader, Col, Form, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import type { WhatsappSettings } from './types'

type Props = {
  settings: WhatsappSettings | null
  onSaved: () => void
}

export default function SettingsPanel({ settings, onSaved }: Props) {
  const [id, setId] = useState<string | null>(null)
  const [profileName, setProfileName] = useState('test')
  const [isActive, setIsActive] = useState(false)
  const [accessToken, setAccessToken] = useState('')
  const [phoneNumberId, setPhoneNumberId] = useState('')
  const [businessAccountId, setBusinessAccountId] = useState('')
  const [apiVersion, setApiVersion] = useState('v23.0')
  const [defaultLanguage, setDefaultLanguage] = useState('tr')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!settings) return
    setId(settings.id || null)
    setProfileName(settings.profileName || 'test')
    setIsActive(Boolean(settings.isActive))
    setPhoneNumberId(settings.phoneNumberId || '')
    setBusinessAccountId(settings.businessAccountId || '')
    setApiVersion(settings.apiVersion || 'v23.0')
    setDefaultLanguage(settings.defaultLanguage || 'tr')
    setAccessToken(settings.hasAccessToken ? settings.accessTokenMasked : '')
  }, [settings])

  const save = async () => {
    if (!phoneNumberId.trim()) return toast.info('Phone Number ID zorunlu')
    setSaving(true)
    try {
      const res = await fetch('/api/whatsapp/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, profileName, isActive, accessToken, phoneNumberId, businessAccountId, apiVersion, defaultLanguage }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return toast.error(data.error || 'Kaydedilemedi')
      toast.success('Ayarlar kaydedildi')
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Row>
      <Col xl={8}>
        <Card>
          <CardHeader className="fw-semibold">Meta WhatsApp Cloud API Ayarları</CardHeader>
          <CardBody>
            <Alert variant="info" className="py-2 small">
              Bu bilgiler Meta Business &gt; WhatsApp &gt; API Setup ekranından alınır. Boş bırakılırsa sistem ortam
              değişkenlerini (WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID) kullanır.
            </Alert>
            <Row className="g-3">
              <Col md={6}>
                <Form.Label>Profil Adı</Form.Label>
                <Form.Select value={profileName} onChange={(e) => setProfileName(e.target.value)}>
                  <option value="test">test</option>
                  <option value="prod">prod</option>
                </Form.Select>
              </Col>
              <Col md={6}>
                <Form.Label>Aktif Profil</Form.Label>
                <Form.Check
                  type="switch"
                  id="whatsapp-active-profile"
                  label={isActive ? 'Aktif' : 'Pasif'}
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              </Col>
              <Col md={12}>
                <Form.Label>Access Token</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="EAAG..."
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                />
                <Form.Text className="text-muted">
                  Maskeli görünen değeri değiştirmezseniz mevcut token korunur.
                </Form.Text>
              </Col>
              <Col md={6}>
                <Form.Label>Phone Number ID</Form.Label>
                <Form.Control value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} />
              </Col>
              <Col md={6}>
                <Form.Label>WhatsApp Business Account ID (opsiyonel)</Form.Label>
                <Form.Control value={businessAccountId} onChange={(e) => setBusinessAccountId(e.target.value)} />
              </Col>
              <Col md={6}>
                <Form.Label>API Versiyonu</Form.Label>
                <Form.Control value={apiVersion} onChange={(e) => setApiVersion(e.target.value)} />
              </Col>
              <Col md={6}>
                <Form.Label>Varsayılan Dil Kodu</Form.Label>
                <Form.Control value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value)} />
              </Col>
              <Col md={12}>
                <Button disabled={saving} onClick={save}>
                  {saving ? 'Kaydediliyor...' : 'Kaydet'}
                </Button>
              </Col>
              <Col md={12}>
                <div className="small text-muted">
                  Mevcut profiller:{' '}
                  {(settings?.profiles || []).map((p) => `${p.profileName}${p.isActive ? ' (aktif)' : ''}`).join(', ') || '-'}
                </div>
              </Col>
            </Row>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}
