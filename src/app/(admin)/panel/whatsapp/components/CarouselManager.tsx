'use client'

import { useState } from 'react'
import { Alert, Badge, Button, Card, CardBody, CardHeader, Col, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { getScenarioLabel, scenarioByStyle, styleLabels, type MessageStyle } from '@/lib/whatsapp-scenarios'
import type { Carousel, CardButton, CarouselCard } from './types'

type Props = {
  carousels: Carousel[]
  defaultLanguage: string
  onChange: () => void
}

type EditableCard = {
  imageUrl: string
  title: string
  description: string
  bodyParamsText: string
  buttons: CardButton[]
}

type EditState = {
  id: string | null
  name: string
  templateName: string
  languageCode: string
  templateKind: 'simple' | 'carousel'
  messageStyle: string
  scenario: string
  isActive: boolean
  bodyParamsText: string
  cards: EditableCard[]
}

const emptyCard = (): EditableCard => ({ imageUrl: '', title: '', description: '', bodyParamsText: '', buttons: [] })

const newEditState = (lang: string): EditState => ({
  id: null,
  name: '',
  templateName: '',
  languageCode: lang || 'tr',
  templateKind: 'simple',
  messageStyle: '',
  scenario: '',
  isActive: true,
  bodyParamsText: '',
  cards: [],
})

function toEditState(c: Carousel): EditState {
  const isCarousel = c.templateKind === 'carousel' && c.cards.length >= 2
  return {
    id: c.id,
    name: c.name,
    templateName: c.templateName,
    languageCode: c.languageCode,
    templateKind: isCarousel ? 'carousel' : 'simple',
    messageStyle: c.messageStyle || '',
    scenario: c.scenario || '',
    isActive: c.isActive,
    bodyParamsText: (c.bodyParams || []).join('\n'),
    cards: c.cards.map((card: CarouselCard) => ({
      imageUrl: card.imageUrl,
      title: card.title || '',
      description: card.description || '',
      bodyParamsText: (card.bodyParams || []).join('\n'),
      buttons: (card.buttons || []).map((b) => ({ subType: b.subType, text: b.text || '', payload: b.payload || '' })),
    })),
  }
}

const linesToArray = (text: string) =>
  text
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

export default function CarouselManager({ carousels, defaultLanguage, onChange }: Props) {
  const [edit, setEdit] = useState<EditState | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null)

  const startNew = () => setEdit(newEditState(defaultLanguage))
  const startEdit = (c: Carousel) => setEdit(toEditState(c))
  const cancel = () => setEdit(null)

  const updateCard = (idx: number, patch: Partial<EditableCard>) => {
    if (!edit) return
    const cards = edit.cards.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    setEdit({ ...edit, cards })
  }

  const uploadImage = async (idx: number, file: File) => {
    setUploadingIdx(idx)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = (await res.json().catch(() => ({}))) as { files?: { url: string }[]; error?: string }
      const url = data.files?.[0]?.url
      if (!res.ok || !url) return toast.error(data.error || 'Görsel yüklenemedi')
      updateCard(idx, { imageUrl: url })
      toast.success('Görsel yüklendi')
    } finally {
      setUploadingIdx(null)
    }
  }

  const addCard = () => {
    if (!edit) return
    if (edit.cards.length >= 10) return toast.info('En fazla 10 kart eklenebilir')
    setEdit({ ...edit, cards: [...edit.cards, emptyCard()] })
  }

  const removeCard = (idx: number) => {
    if (!edit) return
    if (edit.cards.length <= 2) return toast.info('En az 2 kart olmalı')
    setEdit({ ...edit, cards: edit.cards.filter((_, i) => i !== idx) })
  }

  const addButton = (cardIdx: number) => {
    if (!edit) return
    const card = edit.cards[cardIdx]
    if (card.buttons.length >= 2) return toast.info('Bir kartta en fazla 2 buton olabilir')
    updateCard(cardIdx, { buttons: [...card.buttons, { subType: 'quick_reply', text: '', payload: '' }] })
  }

  const updateButton = (cardIdx: number, btnIdx: number, patch: Partial<CardButton>) => {
    if (!edit) return
    const card = edit.cards[cardIdx]
    const buttons = card.buttons.map((b, i) => (i === btnIdx ? { ...b, ...patch } : b))
    updateCard(cardIdx, { buttons })
  }

  const removeButton = (cardIdx: number, btnIdx: number) => {
    if (!edit) return
    const card = edit.cards[cardIdx]
    updateCard(cardIdx, { buttons: card.buttons.filter((_, i) => i !== btnIdx) })
  }

  const save = async () => {
    if (!edit) return
    if (!edit.messageStyle || !edit.scenario) return toast.info('Önce mesaj tarzı ve senaryo seçin')
    if (!edit.name.trim() || !edit.templateName.trim()) return toast.info('Şablon adı ve Meta template adı zorunlu')
    if (edit.templateKind === 'carousel') {
      if (edit.cards.length < 2 || edit.cards.length > 10) return toast.info('Carousel 2-10 kart içermeli')
      if (edit.cards.some((c) => !c.imageUrl.trim())) return toast.info('Her kartta görsel URL zorunlu')
    }

    const payload = {
      name: edit.name.trim(),
      templateName: edit.templateName.trim(),
      languageCode: edit.languageCode.trim() || 'tr',
      templateKind: edit.templateKind,
      messageStyle: edit.messageStyle || undefined,
      scenario: edit.scenario || undefined,
      isActive: edit.isActive,
      bodyParams: linesToArray(edit.bodyParamsText),
      cards:
        edit.templateKind === 'carousel'
          ? edit.cards.map((c) => ({
              imageUrl: c.imageUrl.trim(),
              title: c.title.trim(),
              description: c.description.trim(),
              bodyParams: linesToArray(c.bodyParamsText),
              buttons: c.buttons,
            }))
          : [],
    }

    setSaving(true)
    try {
      const url = edit.id ? `/api/whatsapp/carousels/${edit.id}` : '/api/whatsapp/carousels'
      const res = await fetch(url, {
        method: edit.id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return toast.error(data.error || 'Kaydedilemedi')
      toast.success('Şablon kaydedildi')
      setEdit(null)
      onChange()
    } finally {
      setSaving(false)
    }
  }

  const remove = async (c: Carousel) => {
    if (!window.confirm(`"${c.name}" şablonu silinsin mi?`)) return
    const res = await fetch(`/api/whatsapp/carousels/${c.id}`, { method: 'DELETE' })
    if (!res.ok) return toast.error('Silinemedi')
    toast.success('Silindi')
    onChange()
  }

  if (edit) {
    return (
      <Card>
        <CardHeader className="fw-semibold d-flex justify-content-between align-items-center">
          <span>{edit.id ? 'Şablon Düzenle' : 'Yeni Şablon'}</span>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-secondary" onClick={cancel}>
              Vazgeç
            </Button>
            <Button size="sm" disabled={saving} onClick={save}>
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </CardHeader>
        <CardBody>
          <Alert variant="info" className="py-2 small">
            Önce <b>mesaj tarzı</b> ve <b>senaryo</b> seçin. Gönderim ekranında yalnızca bu ikisine uyan kayıtlı şablonlar listelenir.
          </Alert>
          <Row className="g-3 mb-3">
            <Col md={6}>
              <Form.Label>Mesaj Tarzı *</Form.Label>
              <Form.Select
                value={edit.messageStyle}
                onChange={(e) => {
                  const messageStyle = e.target.value
                  setEdit({ ...edit, messageStyle, scenario: '' })
                }}
              >
                <option value="">Seçiniz...</option>
                <option value="bilgilendirme">Bilgilendirme</option>
                <option value="pazarlama">Pazarlama</option>
                <option value="kutlama">Kutlama</option>
                <option value="destek">Destek</option>
              </Form.Select>
            </Col>
            <Col md={6}>
              <Form.Label>Mesaj Senaryosu *</Form.Label>
              <Form.Select
                value={edit.scenario}
                disabled={!edit.messageStyle}
                onChange={(e) => setEdit({ ...edit, scenario: e.target.value })}
              >
                <option value="">{edit.messageStyle ? 'Senaryo seçiniz...' : 'Önce tarz seçin'}</option>
                {(scenarioByStyle[(edit.messageStyle || '') as MessageStyle] || []).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={4}>
              <Form.Label>Şablon Adı (panelde görünen) *</Form.Label>
              <Form.Control
                placeholder="Örn: deneme-1"
                value={edit.name}
                onChange={(e) => setEdit({ ...edit, name: e.target.value })}
              />
            </Col>
            <Col md={4}>
              <Form.Label>Meta Template Adı (onaylı) *</Form.Label>
              <Form.Control
                value={edit.templateName}
                onChange={(e) => setEdit({ ...edit, templateName: e.target.value })}
              />
            </Col>
            <Col md={2}>
              <Form.Label>Dil</Form.Label>
              <Form.Control
                value={edit.languageCode}
                onChange={(e) => setEdit({ ...edit, languageCode: e.target.value })}
              />
            </Col>
            <Col md={2} className="d-flex align-items-end">
              <Form.Check
                type="switch"
                label="Aktif"
                checked={edit.isActive}
                onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })}
              />
            </Col>
            <Col md={12}>
              <Form.Label>Template parametreleri (her satır bir değişken)</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                placeholder={'Örn:\nDeğerli müşterimiz\nYeni portföylerimiz'}
                value={edit.bodyParamsText}
                onChange={(e) => setEdit({ ...edit, bodyParamsText: e.target.value })}
              />
            </Col>
          </Row>

          {edit.templateKind === 'carousel' && (
            <>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <h5 className="mb-0">Kartlar ({edit.cards.length}/10)</h5>
            <Button size="sm" variant="outline-primary" onClick={addCard} disabled={edit.cards.length >= 10}>
              + Kart Ekle
            </Button>
          </div>

          <Row className="g-3">
            {edit.cards.map((card, idx) => (
              <Col md={6} lg={4} key={idx}>
                <Card className="border h-100">
                  <CardHeader className="py-2 d-flex justify-content-between align-items-center">
                    <span className="fw-semibold">Kart {idx + 1}</span>
                    <Button
                      size="sm"
                      variant="outline-danger"
                      onClick={() => removeCard(idx)}
                      disabled={edit.cards.length <= 2}
                    >
                      Sil
                    </Button>
                  </CardHeader>
                  <CardBody className="d-flex flex-column gap-2">
                    <div>
                      <Form.Label className="small mb-1">Görsel</Form.Label>
                      {card.imageUrl && (
                        <div className="mb-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={card.imageUrl}
                            alt={`Kart ${idx + 1}`}
                            style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 6 }}
                            onError={(e) => {
                              ;(e.currentTarget as HTMLImageElement).style.opacity = '0.3'
                            }}
                          />
                        </div>
                      )}
                      <Form.Control
                        type="file"
                        size="sm"
                        accept="image/*"
                        className="mb-1"
                        disabled={uploadingIdx === idx}
                        onChange={(e) => {
                          const f = (e.target as HTMLInputElement).files?.[0]
                          if (f) uploadImage(idx, f)
                          ;(e.target as HTMLInputElement).value = ''
                        }}
                      />
                      {uploadingIdx === idx && <div className="small text-muted mb-1">Yükleniyor...</div>}
                      <Form.Control
                        size="sm"
                        placeholder="veya https://... görsel adresi"
                        value={card.imageUrl}
                        onChange={(e) => updateCard(idx, { imageUrl: e.target.value })}
                      />
                    </div>
                    <div>
                      <Form.Label className="small mb-1">Başlık</Form.Label>
                      <Form.Control
                        size="sm"
                        value={card.title}
                        onChange={(e) => updateCard(idx, { title: e.target.value })}
                      />
                    </div>
                    <div>
                      <Form.Label className="small mb-1">Açıklama</Form.Label>
                      <Form.Control
                        size="sm"
                        as="textarea"
                        rows={2}
                        value={card.description}
                        onChange={(e) => updateCard(idx, { description: e.target.value })}
                      />
                    </div>
                    <div>
                      <Form.Label className="small mb-1">Kart Gövde Değişkenleri (her satır bir değişken)</Form.Label>
                      <Form.Control
                        size="sm"
                        as="textarea"
                        rows={2}
                        value={card.bodyParamsText}
                        onChange={(e) => updateCard(idx, { bodyParamsText: e.target.value })}
                      />
                    </div>
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <Form.Label className="small mb-0">Butonlar ({card.buttons.length}/2)</Form.Label>
                        <Button
                          size="sm"
                          variant="link"
                          className="p-0"
                          onClick={() => addButton(idx)}
                          disabled={card.buttons.length >= 2}
                        >
                          + Buton
                        </Button>
                      </div>
                      {card.buttons.map((btn, bi) => (
                        <div key={bi} className="border rounded p-2 mb-2">
                          <Form.Select
                            size="sm"
                            className="mb-1"
                            value={btn.subType}
                            onChange={(e) => updateButton(idx, bi, { subType: e.target.value as CardButton['subType'] })}
                          >
                            <option value="quick_reply">Hızlı Yanıt (payload)</option>
                            <option value="url">URL (dinamik son ek)</option>
                          </Form.Select>
                          {btn.subType === 'url' ? (
                            <Form.Control
                              size="sm"
                              placeholder="URL değişkeni (örn: products/1)"
                              value={btn.text || ''}
                              onChange={(e) => updateButton(idx, bi, { text: e.target.value })}
                            />
                          ) : (
                            <Form.Control
                              size="sm"
                              placeholder="Payload"
                              value={btn.payload || ''}
                              onChange={(e) => updateButton(idx, bi, { payload: e.target.value })}
                            />
                          )}
                          <Button
                            size="sm"
                            variant="link"
                            className="p-0 text-danger mt-1"
                            onClick={() => removeButton(idx, bi)}
                          >
                            Butonu kaldır
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardBody>
                </Card>
              </Col>
            ))}
          </Row>
            </>
          )}
        </CardBody>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="fw-semibold d-flex justify-content-between align-items-center">
        <span>WhatsApp Şablonları</span>
        <Button size="sm" onClick={startNew}>
          + Yeni Şablon
        </Button>
      </CardHeader>
      <CardBody className="p-0">
        <div className="table-responsive">
          <Table hover className="mb-0 align-middle">
            <thead>
              <tr>
                <th>Ad</th>
                <th>Tarz</th>
                <th>Senaryo</th>
                <th>Meta Template</th>
                <th>Dil</th>
                <th>Durum</th>
                <th className="text-end">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {carousels.map((c) => (
                <tr key={c.id}>
                  <td className="fw-semibold">{c.name}</td>
                  <td>{c.messageStyle ? styleLabels[c.messageStyle] || c.messageStyle : '-'}</td>
                  <td>{c.scenario ? getScenarioLabel(c.scenario) : '-'}</td>
                  <td className="small">{c.templateName}</td>
                  <td>{c.languageCode}</td>
                  <td>
                    <Badge bg={c.isActive ? 'success' : 'secondary'}>{c.isActive ? 'Aktif' : 'Pasif'}</Badge>
                  </td>
                  <td className="text-end">
                    <Button size="sm" variant="outline-secondary" className="me-2" onClick={() => startEdit(c)}>
                      Düzenle
                    </Button>
                    <Button size="sm" variant="outline-danger" onClick={() => remove(c)}>
                      Sil
                    </Button>
                  </td>
                </tr>
              ))}
              {!carousels.length && (
                <tr>
                  <td colSpan={7} className="text-muted text-center py-3">
                    Henüz şablon eklenmedi. Hoş geldiniz, portföy tanıtımı gibi şablonları buradan tanımlayın.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      </CardBody>
    </Card>
  )
}
