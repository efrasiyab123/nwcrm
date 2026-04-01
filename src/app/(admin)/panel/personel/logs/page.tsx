'use client'

import { useEffect, useMemo, useState } from 'react'
import PageTitle from '@/components/PageTitle'
import { Badge, Button, Card, CardBody, CardHeader, Col, Form, Modal, Row, Table } from 'react-bootstrap'

type LogItem = {
  id: string
  userId?: string | null
  userEmail?: string | null
  userName?: string | null
  action: string
  entityType: string
  entityId?: string | null
  entityLabel?: string | null
  payload?: unknown
  ipAddress?: string | null
  userAgent?: string | null
  createdAt: string
}

type UserItem = {
  id: string
  email: string
  firstName?: string | null
  lastName?: string | null
}

export default function PersonelLogsPage() {
  const [loading, setLoading] = useState(false)
  const [logs, setLogs] = useState<LogItem[]>([])
  const [users, setUsers] = useState<UserItem[]>([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [limit] = useState(50)

  const [q, setQ] = useState('')
  const [userId, setUserId] = useState('')
  const [action, setAction] = useState('')
  const [entityType, setEntityType] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selected, setSelected] = useState<LogItem | null>(null)

  const fetchUsers = async () => {
    const res = await fetch('/api/users', { cache: 'no-store' })
    const data = (await res.json().catch(() => [])) as UserItem[]
    setUsers(Array.isArray(data) ? data : [])
  }

  const fetchLogs = async (nextOffset = offset) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (userId) params.set('userId', userId)
      if (action) params.set('action', action)
      if (entityType) params.set('entityType', entityType)
      if (from) params.set('from', from)
      if (to) params.set('to', to)
      params.set('offset', String(nextOffset))
      params.set('limit', String(limit))
      const res = await fetch(`/api/personel/logs?${params.toString()}`, { cache: 'no-store' })
      const data = (await res.json().catch(() => ({}))) as { items?: LogItem[]; total?: number }
      setLogs(Array.isArray(data.items) ? data.items : [])
      setTotal(Number(data.total || 0))
      setOffset(nextOffset)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
    fetchLogs(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / limit)), [total, limit])
  const currentPage = useMemo(() => Math.floor(offset / limit) + 1, [offset, limit])

  return (
    <>
      <PageTitle title="İşlem Geçmişi (Log)" subName="Müşteri & Personel" />
      <Card className="mb-3">
        <CardHeader className="fw-semibold">Filtreler</CardHeader>
        <CardBody>
          <Row className="g-2 align-items-end">
            <Col md={3}>
              <Form.Label className="small">Arama</Form.Label>
              <Form.Control value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kullanıcı, aksiyon, kayıt..." />
            </Col>
            <Col md={2}>
              <Form.Label className="small">Personel</Form.Label>
              <Form.Select value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">Tümü</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={2}>
              <Form.Label className="small">Aksiyon</Form.Label>
              <Form.Control value={action} onChange={(e) => setAction(e.target.value)} placeholder="PROPERTY_CREATED" />
            </Col>
            <Col md={2}>
              <Form.Label className="small">Kayıt Tipi</Form.Label>
              <Form.Control value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder="PROPERTY" />
            </Col>
            <Col md={1}>
              <Form.Label className="small">Baş.</Form.Label>
              <Form.Control type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Col>
            <Col md={1}>
              <Form.Label className="small">Bit.</Form.Label>
              <Form.Control type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </Col>
            <Col md={1} className="d-flex gap-1">
              <Button onClick={() => fetchLogs(0)}>Uygula</Button>
            </Col>
          </Row>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Personel</th>
                  <th>Aksiyon</th>
                  <th>Kayıt Tipi</th>
                  <th>Kayıt</th>
                  <th>Detay</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.createdAt).toLocaleString('tr-TR')}</td>
                    <td>{l.userName || l.userEmail || 'Bilinmiyor'}</td>
                    <td>
                      <Badge bg="secondary">{l.action}</Badge>
                    </td>
                    <td>{l.entityType}</td>
                    <td>{l.entityLabel || l.entityId || '-'}</td>
                    <td>
                      <Button size="sm" variant="outline-dark" onClick={() => setSelected(l)}>
                        Aç
                      </Button>
                    </td>
                  </tr>
                ))}
                {!logs.length && (
                  <tr>
                    <td colSpan={6} className="text-muted">
                      {loading ? 'Yükleniyor...' : 'Log bulunamadı'}
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <div className="d-flex justify-content-between align-items-center mt-2">
        <div className="small text-muted">Toplam kayıt: {total}</div>
        <div className="d-flex align-items-center gap-2">
          <Button size="sm" variant="outline-secondary" disabled={offset === 0} onClick={() => fetchLogs(Math.max(0, offset - limit))}>
            Önceki
          </Button>
          <span className="small text-muted">
            {currentPage} / {totalPages}
          </span>
          <Button size="sm" variant="outline-secondary" disabled={offset + limit >= total} onClick={() => fetchLogs(offset + limit)}>
            Sonraki
          </Button>
        </div>
      </div>

      <Modal show={!!selected} onHide={() => setSelected(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Log Detayı</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!selected ? null : (
            <div className="small">
              <div>
                <strong>Tarih:</strong> {new Date(selected.createdAt).toLocaleString('tr-TR')}
              </div>
              <div>
                <strong>Personel:</strong> {selected.userName || selected.userEmail || 'Bilinmiyor'}
              </div>
              <div>
                <strong>Aksiyon:</strong> {selected.action}
              </div>
              <div>
                <strong>Kayıt Tipi:</strong> {selected.entityType}
              </div>
              <div>
                <strong>Kayıt:</strong> {selected.entityLabel || selected.entityId || '-'}
              </div>
              <div>
                <strong>IP:</strong> {selected.ipAddress || '-'}
              </div>
              <div className="mt-2">
                <strong>Payload</strong>
                <pre className="mt-1 mb-0 p-2 bg-light border rounded" style={{ whiteSpace: 'pre-wrap' }}>
                  {JSON.stringify(selected.payload ?? null, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </Modal.Body>
      </Modal>
    </>
  )
}
