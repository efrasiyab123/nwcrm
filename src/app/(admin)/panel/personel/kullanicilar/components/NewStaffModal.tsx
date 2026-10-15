'use client'

import { useEffect, useId, useState } from 'react'
import { Alert, Button, Col, Form, Modal, Row } from 'react-bootstrap'
import { toast } from 'react-toastify'
import { PASSWORD_RULE_TEXT, passwordProblem } from '@/lib/password-policy'
import { roleLabel } from '@/lib/office-roles'

type Office = { id: string; name: string }

// Office managers add staff straight into their own office; headquarters may pick the office.
export default function NewStaffModal({ show, roles, onClose, onCreated }: { show: boolean; roles: string[]; onClose: () => void; onCreated: () => void }) {
  const formId = useId()
  const [offices, setOffices] = useState<Office[]>([])
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', role: 'Danisman', password: '', officeId: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!show) return
    fetch('/api/offices', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { offices: [] }))
      .then((d) => setOffices(d.canManage ? d.offices.filter((o: { isActive: boolean }) => o.isActive) : []))
      .catch(() => setOffices([]))
  }, [show])

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setError('')
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    const problem = passwordProblem(form.password)
    if (problem) return setError(problem)
    setBusy(true)
    try {
      const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Personel eklenemedi')
      toast.success('Personel eklendi; geçici şifreyi kendisine iletin')
      setForm({ firstName: '', lastName: '', email: '', role: 'Danisman', password: '', officeId: '' })
      onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Personel eklenemedi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal show={show} onHide={() => !busy && onClose()} centered backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title>Personel ekle</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Form id={formId} onSubmit={save}>
          <fieldset disabled={busy}>
            {error && <Alert variant="danger">{error}</Alert>}
            <Row className="g-3">
              <Col sm={6}>
                <Form.Group controlId={`${formId}-first`}>
                  <Form.Label>Ad *</Form.Label>
                  <Form.Control value={form.firstName} maxLength={100} onChange={(e) => set('firstName', e.target.value)} required autoFocus />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId={`${formId}-last`}>
                  <Form.Label>Soyad</Form.Label>
                  <Form.Control value={form.lastName} maxLength={100} onChange={(e) => set('lastName', e.target.value)} />
                </Form.Group>
              </Col>
              <Col sm={12}>
                <Form.Group controlId={`${formId}-email`}>
                  <Form.Label>E-posta *</Form.Label>
                  <Form.Control type="email" value={form.email} onChange={(e) => set('email', e.target.value)} required />
                </Form.Group>
              </Col>
              <Col sm={offices.length ? 6 : 12}>
                <Form.Group controlId={`${formId}-role`}>
                  <Form.Label>Rol</Form.Label>
                  <Form.Select value={form.role} onChange={(e) => set('role', e.target.value)}>
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {roleLabel(r)}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
              {offices.length > 0 && (
                <Col sm={6}>
                  <Form.Group controlId={`${formId}-office`}>
                    <Form.Label>Ofis</Form.Label>
                    <Form.Select value={form.officeId} onChange={(e) => set('officeId', e.target.value)}>
                      <option value="">Benim ofisim</option>
                      {offices.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}
              <Col sm={12}>
                <Form.Group controlId={`${formId}-password`}>
                  <Form.Label>Geçici şifre *</Form.Label>
                  <Form.Control value={form.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" required />
                  <Form.Text>{PASSWORD_RULE_TEXT}. Personel ilk girişten sonra profilinden değiştirebilir.</Form.Text>
                </Form.Group>
              </Col>
            </Row>
          </fieldset>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onClose} disabled={busy}>
          Vazgeç
        </Button>
        <Button form={formId} type="submit" disabled={busy}>
          {busy ? 'Ekleniyor…' : 'Personeli ekle'}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
