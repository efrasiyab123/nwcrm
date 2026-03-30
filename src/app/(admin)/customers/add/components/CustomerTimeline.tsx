'use client'

import { Button, Card, CardBody, CardHeader, CardTitle, Col, Form, Row } from 'react-bootstrap'
import { useState } from 'react'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import type { TimelineEntry } from '../types/talep'

type CustomerTimelineProps = {
  entries: TimelineEntry[]
  onChange: (entries: TimelineEntry[]) => void
}

function formatOlusturulma(ts: number): string {
  const d = new Date(ts)
  return d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function CustomerTimeline({ entries, onChange }: CustomerTimelineProps) {
  const [time, setTime] = useState('')
  const [text, setText] = useState('')
  const [eventDate, setEventDate] = useState('') // YYYY-MM-DD for input

  const addEntry = () => {
    const t = time.trim()
    const txt = text.trim()
    if (!t || !txt) return
    const id = `tl-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    const createdAt = Date.now()
    onChange([...entries, { id, time: t, text: txt, date: eventDate || undefined, createdAt }])
    setTime('')
    setText('')
    setEventDate('')
  }

  const removeEntry = (id: string) => {
    onChange(entries.filter((e) => e.id !== id))
  }

  // En yeniden eskiye (yukarı doğru: en altta en yeni)
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <Card className="mt-3">
      <CardHeader>
        <CardTitle as="h4" className="mb-1">Zaman Çizelgesi</CardTitle>
        <p className="text-muted small mb-0">Şu saate aradık, bunu verdik gibi notları ekleyin. Yukarı doğru kronolojik görünür.</p>
      </CardHeader>
      <CardBody>
        <Row className="g-2 mb-4">
          <Col md={2}>
            <Form.Group>
              <Form.Label>Tarih</Form.Label>
              <Form.Control type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} title="Olay tarihi (opsiyonel)" />
              <Form.Text className="text-muted small">Opsiyonel</Form.Text>
            </Form.Group>
          </Col>
          <Col md={2}>
            <Form.Group>
              <Form.Label>Saat</Form.Label>
              <Form.Control type="time" value={time} onChange={(e) => setTime(e.target.value)} placeholder="14:00" />
            </Form.Group>
          </Col>
          <Col md={6}>
            <Form.Group>
              <Form.Label>Not</Form.Label>
              <Form.Control type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Örn: Aradık / Talep girildi / Verdik: ilan listesi" />
            </Form.Group>
          </Col>
          <Col md={2} className="d-flex align-items-end">
            <Button variant="primary" onClick={addEntry} disabled={!time.trim() || !text.trim()} className="w-100">
              <IconifyIcon icon="solar:add-circle-bold" className="me-1" /> Ekle
            </Button>
          </Col>
        </Row>
        <p className="text-muted small mb-3">Oluşturulma tarihi her kayıtta otomatik eklenir.</p>

        {sorted.length === 0 ? (
          <div className="text-center text-muted py-4 border border-dashed rounded">
            <IconifyIcon icon="solar:clock-circle-bold-duotone" width={40} height={40} className="mb-2" />
            <p className="mb-0">Henüz kayıt yok. Saat ve not girip &quot;Ekle&quot; ile ekleyin.</p>
          </div>
        ) : (
          <div className="border-start border-2 border-primary ps-3">
            {sorted.map((entry, index) => (
              <div key={entry.id} className="position-relative mb-4">
                <span className="position-absolute start-0 translate-middle bg-primary rounded-circle" style={{ width: 10, height: 10, marginLeft: -16, top: 8 }} />
                <div className="d-flex justify-content-between align-items-start gap-2">
                  <div>
                    {entry.date && (
                      <span className="text-muted me-2">{new Date(entry.date).toLocaleDateString('tr-TR')}</span>
                    )}
                    <span className="fw-semibold text-primary">{entry.time}</span>
                    <span className="ms-2">{entry.text}</span>
                    <br />
                    <small className="text-muted d-block mt-1">
                      <strong>Oluşturulma tarihi:</strong> {formatOlusturulma(entry.createdAt)}
                    </small>
                  </div>
                  <Button variant="link" size="sm" className="text-danger p-0" onClick={() => removeEntry(entry.id)}>
                    <IconifyIcon icon="solar:trash-bin-2-broken" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  )
}
