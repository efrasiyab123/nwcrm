'use client'

import { useEffect, useMemo, useState } from 'react'
import { Badge, Button, Card, CardBody, CardHeader, Col, Form, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

type QuickTemplate = {
  id: string
  title: string
  message: string
  level: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
}

type UserItem = { id: string; email: string; firstName?: string | null; lastName?: string | null; role?: string }

type BroadcastItem = {
  id: string
  title: string
  message: string
  channel: string
  targetType: string
  targetRoles?: string[] | null
  targetUserIds?: string[] | null
  createdAt: string
}

const templates: QuickTemplate[] = [
  { id: 'tpl-1', title: 'Acil Ofis Toplantısı', message: 'Tüm ekip 15 dakika içinde toplantı odasına geçsin.', level: 'HIGH' },
  { id: 'tpl-2', title: 'Müşteri Görüşmesi Hazırlık', message: 'İlgili portföy dosyaları hazır edilip CRM notları güncellensin.', level: 'MEDIUM' },
  { id: 'tpl-3', title: 'Saha Öncelik Değişikliği', message: 'Sahadaki mevcut görev bırakılıp yeni acil adrese geçilsin.', level: 'CRITICAL' },
]

export default function HizliMesajlarClient() {
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [channel, setChannel] = useState('office')
  const [targetType, setTargetType] = useState<'ALL' | 'GROUPS' | 'USERS'>('ALL')
  const [targetRoles, setTargetRoles] = useState<string[]>([])
  const [targetUserIds, setTargetUserIds] = useState<string[]>([])
  const [users, setUsers] = useState<UserItem[]>([])
  const [history, setHistory] = useState<BroadcastItem[]>([])
  const [sending, setSending] = useState(false)

  const roles = useMemo(() => Array.from(new Set(users.map((u) => u.role || 'User'))), [users])

  const applyTemplate = (tpl: QuickTemplate) => {
    setTitle(tpl.title)
    setMessage(tpl.message)
  }

  const fetchData = async () => {
    const [uRes, hRes] = await Promise.all([
      fetch('/api/users', { cache: 'no-store' }),
      fetch('/api/notifications/broadcast', { cache: 'no-store' }),
    ])
    const usersData = (await uRes.json().catch(() => [])) as UserItem[]
    const historyData = (await hRes.json().catch(() => ({}))) as { items?: BroadcastItem[] }
    setUsers(Array.isArray(usersData) ? usersData : [])
    setHistory(Array.isArray(historyData.items) ? historyData.items : [])
  }

  useEffect(() => {
    fetchData().catch(() => undefined)
  }, [])

  const sendMessage = async () => {
    if (!title.trim() || !message.trim()) return toast.info('Başlık ve mesaj zorunlu')
    if (targetType === 'GROUPS' && targetRoles.length === 0) return toast.info('En az bir grup seç')
    if (targetType === 'USERS' && targetUserIds.length === 0) return toast.info('En az bir kişi seç')

    setSending(true)
    try {
      const res = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, message, channel, targetType, targetRoles, targetUserIds }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) return toast.error(data.error || 'Gönderilemedi')
      toast.success('Bildirim gönderildi')
      setTitle('')
      setMessage('')
      setTargetType('ALL')
      setTargetRoles([])
      setTargetUserIds([])
      fetchData()
    } finally {
      setSending(false)
    }
  }

  return (
    <Row className="g-3">
      <Col xl={4}>
        <Card>
          <CardHeader className="fw-semibold">Hazır Mesaj Şablonları</CardHeader>
          <CardBody className="d-flex flex-column gap-2">
            {templates.map((tpl) => (
              <Button key={tpl.id} variant="outline-secondary" className="text-start" onClick={() => applyTemplate(tpl)}>
                <div className="fw-semibold">{tpl.title}</div>
                <div className="small text-muted">{tpl.message}</div>
                <Badge bg={tpl.level === 'CRITICAL' ? 'danger' : tpl.level === 'HIGH' ? 'warning' : 'secondary'} className="mt-1">
                  {tpl.level}
                </Badge>
              </Button>
            ))}
          </CardBody>
        </Card>
      </Col>
      <Col xl={8}>
        <Card>
          <CardHeader className="fw-semibold">Yeni Bildirim</CardHeader>
          <CardBody>
            <Row className="g-2">
              <Col md={6}>
                <Form.Label>Başlık</Form.Label>
                <Form.Control value={title} onChange={(e) => setTitle(e.target.value)} />
              </Col>
              <Col md={3}>
                <Form.Label>Kanal</Form.Label>
                <Form.Select value={channel} onChange={(e) => setChannel(e.target.value)}>
                  <option value="office">Ofis İçi</option>
                  <option value="sms">SMS</option>
                  <option value="whatsapp">WhatsApp</option>
                </Form.Select>
              </Col>
              <Col md={3}>
                <Form.Label>Gönderim Tipi</Form.Label>
                <Form.Select value={targetType} onChange={(e) => setTargetType(e.target.value as 'ALL' | 'GROUPS' | 'USERS')}>
                  <option value="ALL">Herkese</option>
                  <option value="GROUPS">Gruba</option>
                  <option value="USERS">Kişiye</option>
                </Form.Select>
              </Col>
              {targetType === 'GROUPS' && (
                <Col md={12}>
                  <Form.Label>Gruplar (rol bazlı)</Form.Label>
                  <Form.Select
                    multiple
                    value={targetRoles}
                    onChange={(e) => setTargetRoles(Array.from(e.target.selectedOptions).map((x) => x.value))}
                    style={{ minHeight: 120 }}
                  >
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Form.Select>
                </Col>
              )}
              {targetType === 'USERS' && (
                <Col md={12}>
                  <Form.Label>Kişiler</Form.Label>
                  <Form.Select
                    multiple
                    value={targetUserIds}
                    onChange={(e) => setTargetUserIds(Array.from(e.target.selectedOptions).map((x) => x.value))}
                    style={{ minHeight: 140 }}
                  >
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email} ({u.role || 'User'})
                      </option>
                    ))}
                  </Form.Select>
                </Col>
              )}
              <Col md={12}>
                <Form.Label>Mesaj</Form.Label>
                <Form.Control as="textarea" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} />
              </Col>
              <Col md={12} className="d-flex justify-content-end">
                <Button disabled={sending} onClick={sendMessage}>
                  {sending ? 'Gönderiliyor...' : 'Gönder'}
                </Button>
              </Col>
            </Row>
          </CardBody>
        </Card>

        <Card className="mt-3">
          <CardHeader className="fw-semibold">Gönderim Geçmişi</CardHeader>
          <CardBody className="p-0">
            <div className="table-responsive">
              <Table hover className="mb-0">
                <thead>
                  <tr>
                    <th>Tarih</th>
                    <th>Başlık</th>
                    <th>Kanal</th>
                    <th>Hedef</th>
                    <th>Mesaj</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.createdAt).toLocaleString('tr-TR')}</td>
                      <td>{h.title}</td>
                      <td>{h.channel}</td>
                      <td>
                        {h.targetType === 'ALL'
                          ? 'Herkes'
                          : h.targetType === 'GROUPS'
                            ? `Gruplar: ${(h.targetRoles || []).join(', ')}`
                            : `Kişi: ${(h.targetUserIds || []).length}`}
                      </td>
                      <td>{h.message}</td>
                    </tr>
                  ))}
                  {!history.length && (
                    <tr>
                      <td colSpan={5} className="text-muted">
                        Henüz gönderim yok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </Table>
            </div>
          </CardBody>
        </Card>
      </Col>
    </Row>
  )
}
