'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { Alert, Badge, Button, Card, CardBody, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { PASSWORD_RULE_TEXT } from '@/lib/password-policy'

type Office = {
  id: string
  name: string
  city: string
  isHeadquarters: boolean
  isActive: boolean
  managers: Array<{ id: string; name: string }>
  _count?: { users: number; customers: number; properties: number }
}
type Staff = { id: string; firstName: string | null; lastName: string | null; email: string; officeId?: string | null; office?: { name: string } | null }

async function send(url: string, method: string, body: unknown) {
  const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'İşlem tamamlanamadı')
  return d
}

function NewOfficeModal({ staff, onClose, onCreated }: { staff: Staff[]; onClose: () => void; onCreated: () => void }) {
  const formId = useId()
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [mode, setMode] = useState<'new' | 'existing' | 'later'>('new')
  const [existingUserId, setExistingUserId] = useState('')
  const [manager, setManager] = useState({ firstName: '', lastName: '', email: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (mode === 'existing' && !existingUserId) return setError('Yetkili olacak personeli seçin.')
    setBusy(true)
    setError('')
    try {
      await send('/api/offices', 'POST', {
        name,
        city,
        manager: mode === 'existing' ? { existingUserId } : mode === 'new' ? manager : {},
      })
      toast.success(`${name} ofisi açıldı`)
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ofis açılamadı')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show onHide={() => !busy && onClose()} centered backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Yeni ofis</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <Row className="g-3 mb-3">
              <Col sm={7}>
                <Form.Group controlId={`${formId}-name`}>
                  <Form.Label>Ofis adı *</Form.Label>
                  <Form.Control value={name} maxLength={100} onChange={(e) => setName(e.target.value)} placeholder="Antalya Lara" required autoFocus />
                </Form.Group>
              </Col>
              <Col sm={5}>
                <Form.Group controlId={`${formId}-city`}>
                  <Form.Label>Şehir</Form.Label>
                  <Form.Control value={city} maxLength={100} onChange={(e) => setCity(e.target.value)} placeholder="Antalya" />
                </Form.Group>
              </Col>
            </Row>
            <Form.Label>Ofis yetkilisi</Form.Label>
            <div className="d-flex flex-wrap gap-3 mb-3">
              <Form.Check type="radio" id={`${formId}-m-new`} name={`${formId}-m`} label="Yeni hesap aç" checked={mode === 'new'} onChange={() => setMode('new')} />
              <Form.Check type="radio" id={`${formId}-m-ex`} name={`${formId}-m`} label="Mevcut personeli ata" checked={mode === 'existing'} onChange={() => setMode('existing')} />
              <Form.Check type="radio" id={`${formId}-m-later`} name={`${formId}-m`} label="Sonra atarım" checked={mode === 'later'} onChange={() => setMode('later')} />
            </div>
            {mode === 'new' && (
              <Row className="g-2">
                <Col sm={6}>
                  <Form.Control aria-label="Yetkili adı" placeholder="Ad" value={manager.firstName} onChange={(e) => setManager({ ...manager, firstName: e.target.value })} required />
                </Col>
                <Col sm={6}>
                  <Form.Control aria-label="Yetkili soyadı" placeholder="Soyad" value={manager.lastName} onChange={(e) => setManager({ ...manager, lastName: e.target.value })} />
                </Col>
                <Col sm={12}>
                  <Form.Control aria-label="Yetkili e-postası" type="email" placeholder="E-posta" value={manager.email} onChange={(e) => setManager({ ...manager, email: e.target.value })} required />
                </Col>
                <Col sm={12}>
                  <Form.Control aria-label="Geçici şifre" placeholder="Geçici şifre" autoComplete="new-password" value={manager.password} onChange={(e) => setManager({ ...manager, password: e.target.value })} required />
                  <Form.Text>{PASSWORD_RULE_TEXT}</Form.Text>
                </Col>
              </Row>
            )}
            {mode === 'existing' && (
              <>
                <Form.Select aria-label="Yetkili olacak personel" value={existingUserId} onChange={(e) => setExistingUserId(e.target.value)}>
                  <option value="">Personel seçin</option>
                  {staff.map((u) => (
                    <option key={u.id} value={u.id}>
                      {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email} · {u.office?.name || 'Merkez'}
                    </option>
                  ))}
                </Form.Select>
                <Form.Text>Seçilen kişi bu ofise taşınır ve Broker / Yönetici rolü alır.</Form.Text>
              </>
            )}
            <Alert variant="info" className="small mt-3 mb-0">
              Ofis yetkilisi kendi ofisine personel ekler ve yetki verir. Müşterileri ofise özeldir; ilanları tüm ağda görünür.
            </Alert>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" disabled={busy} onClick={onClose}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Açılıyor…' : 'Ofisi aç'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default function OfficesView() {
  const [offices, setOffices] = useState<Office[]>([])
  const [canManage, setCanManage] = useState(false)
  const [staff, setStaff] = useState<Staff[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [o, u] = await Promise.all([fetch('/api/offices', { cache: 'no-store' }), fetch('/api/users', { cache: 'no-store' })])
      const od = await o.json()
      if (!o.ok) throw new Error(od.error || 'Ofisler yüklenemedi')
      setOffices(od.offices)
      setCanManage(od.canManage)
      setStaff(u.ok ? await u.json() : [])
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ofisler yüklenemedi')
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  async function toggle(office: Office) {
    if (office.isActive && !window.confirm(`${office.name} kapatılsın mı? Ofisteki tüm personelin girişi kapanır; kayıtlar silinmez.`)) return
    setBusy(office.id)
    try {
      await send(`/api/offices/${office.id}`, 'PATCH', { isActive: !office.isActive })
      toast.success(office.isActive ? 'Ofis kapatıldı' : 'Ofis yeniden açıldı; personeli Personel ekranından aktifleştirin')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Güncellenemedi')
    } finally {
      setBusy(null)
    }
  }

  async function moveStaff(userId: string, officeId: string) {
    setBusy(userId)
    try {
      await send(`/api/users/${userId}`, 'PATCH', { officeId })
      toast.success('Personel taşındı')
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Taşınamadı')
    } finally {
      setBusy(null)
    }
  }

  if (loading) return <p role="status">Ofisler yükleniyor…</p>
  return (
    <>
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-muted mb-0">{canManage ? 'Ofis açın, yetkilisini atayın ve personeli ofisler arasında taşıyın.' : 'Ağdaki ofisler. Yeni ofisi genel merkez açar.'}</p>
        {canManage && <Button onClick={() => setCreating(true)}>Yeni ofis</Button>}
      </div>
      <Row className="g-3 mb-4">
        {offices.map((o) => (
          <Col key={o.id} md={6} xl={4}>
            <Card className={`border-0 shadow-sm h-100 ${o.isActive ? '' : 'opacity-75'}`}>
              <CardBody>
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <div>
                    <h5 className="mb-0">{o.name}</h5>
                    <small className="text-muted">{o.city || '—'}</small>
                  </div>
                  <div className="d-flex gap-1">
                    {o.isHeadquarters && <Badge bg="primary">Genel merkez</Badge>}
                    {!o.isActive && <Badge bg="secondary">Kapalı</Badge>}
                  </div>
                </div>
                <div className="small mb-2">
                  Yetkili: {o.managers.length ? o.managers.map((m) => m.name).join(', ') : <span className="text-warning">atanmadı</span>}
                </div>
                {o._count && (
                  <div className="d-flex gap-3 small text-muted mb-3">
                    <span>{o._count.users} personel</span>
                    <span>{o._count.customers.toLocaleString('tr-TR')} müşteri</span>
                    <span>{o._count.properties} ilan</span>
                  </div>
                )}
                {canManage && !o.isHeadquarters && (
                  <Button size="sm" variant={o.isActive ? 'outline-danger' : 'outline-success'} disabled={busy === o.id} onClick={() => toggle(o)}>
                    {o.isActive ? 'Ofisi kapat' : 'Yeniden aç'}
                  </Button>
                )}
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>

      {canManage && staff.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardBody>
            <h5>Personelin ofisi</h5>
            <Table size="sm" responsive className="align-middle mb-0">
              <thead>
                <tr>
                  <th>Personel</th>
                  <th>E-posta</th>
                  <th style={{ width: 240 }}>Ofis</th>
                </tr>
              </thead>
              <tbody>
                {staff.map((u) => (
                  <tr key={u.id}>
                    <td>{[u.firstName, u.lastName].filter(Boolean).join(' ') || '—'}</td>
                    <td className="small">{u.email}</td>
                    <td>
                      <Form.Select
                        size="sm"
                        aria-label={`${u.email} ofisi`}
                        value={u.officeId || ''}
                        disabled={busy === u.id}
                        onChange={(e) => e.target.value && moveStaff(u.id, e.target.value)}>
                        {!u.officeId && <option value="">Merkez (atanmamış)</option>}
                        {offices
                          .filter((o) => o.isActive)
                          .map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name}
                            </option>
                          ))}
                      </Form.Select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardBody>
        </Card>
      )}

      {creating && <NewOfficeModal staff={staff} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); void load() }} />}
    </>
  )
}
