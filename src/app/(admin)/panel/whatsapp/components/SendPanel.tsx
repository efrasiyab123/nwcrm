'use client'

import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, Card, CardBody, CardHeader, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import type { Carousel, WhatsappSettings } from './types'
import RecipientPicker, { type RecipientItem } from './RecipientPicker'
import RecipientSegments, { type RecipientFilters } from './RecipientSegments'
import MessageScenarioPicker, { type MessageStyle, type ScenarioType } from './MessageScenarioPicker'
import MessagePreview from './MessagePreview'

type Props = {
  templates: Carousel[]
  settings: WhatsappSettings | null
  onSent: () => void
}

export default function SendPanel({ templates, settings, onSent }: Props) {
  const [toPhone, setToPhone] = useState('')
  const [mode, setMode] = useState<'single' | 'selected' | 'all'>('single')
  const [selectedRecipients, setSelectedRecipients] = useState<RecipientItem[]>([])
  const [draftRecipients, setDraftRecipients] = useState<RecipientItem[]>([])
  const [showRecipientModal, setShowRecipientModal] = useState(false)
  const [filters, setFilters] = useState<RecipientFilters>({})
  const [styleType, setStyleType] = useState<MessageStyle>('')
  const [scenario, setScenario] = useState<ScenarioType>('')
  const [savedTemplateId, setSavedTemplateId] = useState('')
  const [campaignName, setCampaignName] = useState('')
  const [sending, setSending] = useState(false)
  const [scenarioParamOne, setScenarioParamOne] = useState('')
  const [scenarioParamTwo, setScenarioParamTwo] = useState('')

  const configReady = Boolean(settings?.hasAccessToken && settings?.phoneNumberId)
  const scenarioReady = Boolean(styleType && scenario)

  const matchingTemplates = useMemo(() => {
    if (!styleType || !scenario) return []
    return templates.filter(
      (t) => t.isActive && t.messageStyle === styleType && t.scenario === scenario
    )
  }, [templates, styleType, scenario])

  const selectedTemplate = useMemo(
    () => matchingTemplates.find((t) => t.id === savedTemplateId) || null,
    [matchingTemplates, savedTemplateId]
  )

  useEffect(() => {
    setSavedTemplateId('')
  }, [styleType, scenario])

  useEffect(() => {
    if (!matchingTemplates.length) return
    if (matchingTemplates.length === 1) setSavedTemplateId(matchingTemplates[0].id)
  }, [matchingTemplates])

  useEffect(() => {
    if (!selectedTemplate?.bodyParams?.length) return
    const params = selectedTemplate.bodyParams
    setScenarioParamOne(params[0] || '')
    setScenarioParamTwo(params[1] || '')
  }, [selectedTemplate])

  const previewParams = [scenarioParamOne, scenarioParamTwo]
  const previewTemplateName = selectedTemplate?.templateName || ''
  const selectedCountLabel = `${selectedRecipients.length} kişi seçildi`

  const send = async () => {
    if (!scenarioReady) return toast.info('Önce mesaj tarzı ve senaryo seçin')
    if (!savedTemplateId) {
      return toast.info('Bu senaryo için kayıtlı şablon seçin (Şablonlar sekmesinden ekleyin)')
    }
    if (mode === 'single' && toPhone.replace(/\D/g, '').length < 10) {
      return toast.info('Geçerli bir WhatsApp numarası girin')
    }
    if (mode === 'selected' && !selectedRecipients.length) {
      return toast.info('En az bir müşteri seçin')
    }

    setSending(true)
    try {
      const scenarioParams = previewParams.map((x) => x.trim()).filter(Boolean)
      const res = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          campaignName: campaignName || undefined,
          savedTemplateId,
          toPhone: mode === 'single' ? toPhone : undefined,
          scenarioParams,
          selectedCustomers:
            mode === 'selected'
              ? selectedRecipients.map((item) => ({ id: item.id, phone: item.telefon }))
              : undefined,
          filters: mode === 'all' ? filters : undefined,
          batchSize: 25,
          delayMs: 1000,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; sent?: number; failed?: number }
      if (!res.ok) return toast.error(data.error || 'Gönderilemedi')
      toast.success(`Gönderim tamamlandı. Başarılı: ${data.sent ?? 0}, Hatalı: ${data.failed ?? 0}`)
      setToPhone('')
      onSent()
    } finally {
      setSending(false)
    }
  }

  return (
    <Row className="g-3">
      <Col xl={5}>
        <Card>
          <CardHeader className="fw-semibold">WhatsApp Mesaj Gönderimi</CardHeader>
          <CardBody>
            {!configReady && (
              <Alert variant="warning" className="py-2">
                WhatsApp API bilgileri eksik. Lütfen <b>Ayarlar</b> sekmesinden access token ve phone number ID girin.
              </Alert>
            )}
            <MessageScenarioPicker
              styleType={styleType}
              onStyleChange={setStyleType}
              scenario={scenario}
              onChange={setScenario}
            />

            {scenarioReady && (
              <Form.Group className="mb-3">
                <Form.Label>Kayıtlı Şablon</Form.Label>
                <Form.Select
                  value={savedTemplateId}
                  onChange={(e) => setSavedTemplateId(e.target.value)}
                  disabled={!matchingTemplates.length}
                >
                  <option value="">
                    {matchingTemplates.length
                      ? 'Şablon seçiniz...'
                      : 'Bu senaryo için şablon yok — Şablonlar sekmesinde aynı tarz/senaryo ile ekleyin'}
                  </option>
                  {matchingTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Form.Select>
                <Form.Text className="text-muted">
                  Şablonlar, seçtiğiniz <b>tarz + senaryo</b> ile eşleşen kayıtlar arasından listelenir.
                </Form.Text>
              </Form.Group>
            )}

            {scenarioReady && (
              <Row className="g-2 mb-3">
                <Col md={6}>
                  <Form.Control
                    placeholder="Parametre 1 (örn: müşteri adı)"
                    value={scenarioParamOne}
                    onChange={(e) => setScenarioParamOne(e.target.value)}
                  />
                </Col>
                <Col md={6}>
                  <Form.Control
                    placeholder="Parametre 2"
                    value={scenarioParamTwo}
                    onChange={(e) => setScenarioParamTwo(e.target.value)}
                  />
                </Col>
              </Row>
            )}

            <Form.Group className="mb-3">
              <Form.Label>Gönderim Modu</Form.Label>
              <Form.Select value={mode} onChange={(e) => setMode(e.target.value as 'single' | 'selected' | 'all')}>
                <option value="single">Tek numaraya gönder</option>
                <option value="selected">Seçili kişilere gönder</option>
                <option value="all">Filtreye uyan herkese gönder</option>
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Kampanya Adı (opsiyonel)</Form.Label>
              <Form.Control
                placeholder="Örn: Haziran portföy duyurusu"
                value={campaignName}
                onChange={(e) => setCampaignName(e.target.value)}
              />
            </Form.Group>
            {mode === 'single' ? (
              <Form.Group className="mb-3">
                <Form.Label>Müşteri WhatsApp Numarası</Form.Label>
                <Form.Control
                  placeholder="Örn: 905321234567"
                  value={toPhone}
                  onChange={(e) => setToPhone(e.target.value)}
                />
              </Form.Group>
            ) : mode === 'all' ? (
              <RecipientSegments filters={filters} onChange={setFilters} />
            ) : (
              <div className="d-flex align-items-center justify-content-between border rounded p-3 mb-3 bg-light-subtle">
                <div>
                  <div className="fw-semibold">{selectedCountLabel}</div>
                  <div className="small text-muted">Müşteri listesi CRM kayıtlarından gelir</div>
                </div>
                <Button
                  variant="primary"
                  onClick={() => {
                    setDraftRecipients([...selectedRecipients])
                    setShowRecipientModal(true)
                  }}
                >
                  Kişi Seç
                </Button>
              </div>
            )}
            <Button disabled={sending || !configReady || !scenarioReady || !savedTemplateId} onClick={send}>
              {sending ? 'Gönderiliyor...' : 'WhatsApp ile Gönder'}
            </Button>
          </CardBody>
        </Card>
      </Col>

      <Col xl={7}>
        <Card className="h-100">
          <CardHeader className="fw-semibold">Önizleme</CardHeader>
          <CardBody className="p-0" style={{ color: '#111b21' }}>
            {!scenarioReady ? (
              <div className="text-secondary text-center py-5 px-3">
                Önizleme için önce <b>Mesaj Tarzı</b> ve <b>Mesaj Senaryosu</b> seçin.
              </div>
            ) : (
              <div className="p-3">
              <MessagePreview
                styleType={styleType}
                scenario={scenario}
                templateName={previewTemplateName || '—'}
                templateDisplayName={selectedTemplate?.name}
                params={previewParams}
                recipientLabel={mode === 'single' ? toPhone || 'Tek numara' : selectedCountLabel}
              />
              </div>
            )}
          </CardBody>
        </Card>
      </Col>

      <Modal show={showRecipientModal} onHide={() => setShowRecipientModal(false)} size="xl" scrollable>
        <Modal.Header closeButton>
          <Modal.Title>Kime Gönderilecek?</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <RecipientPicker
            selected={draftRecipients}
            filters={filters}
            onFiltersChange={setFilters}
            onSelect={setDraftRecipients}
          />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowRecipientModal(false)}>
            Vazgeç
          </Button>
          <Button
            onClick={() => {
              setSelectedRecipients([...draftRecipients])
              setShowRecipientModal(false)
              toast.success(`${draftRecipients.length} kişi seçildi`)
            }}
          >
            Kaydet ({draftRecipients.length} kişi)
          </Button>
        </Modal.Footer>
      </Modal>
    </Row>
  )
}
