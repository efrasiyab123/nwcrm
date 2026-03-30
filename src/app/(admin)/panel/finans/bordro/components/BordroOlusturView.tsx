'use client'

import { useEffect, useState } from 'react'
import { Card, Form, Row, Col, Button, InputGroup } from 'react-bootstrap'
import { toast } from 'react-toastify'

type Period = { id: string; year: number; month: number; status: string }
type User = { id: string; firstName: string | null; lastName: string | null; email: string }

export default function BordroOlusturView() {
  const [periods, setPeriods] = useState<Period[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [periodId, setPeriodId] = useState('')
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([])
  const [customName, setCustomName] = useState('')
  const [customNames, setCustomNames] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    fetch('/api/finans/closing/periods')
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : []
        setPeriods(list)
        if (list.length && !periodId) setPeriodId(list[0].id)
      })
      .catch(() => setPeriods([]))
  }, [])

  useEffect(() => {
    fetch('/api/finans/closing/users')
      .then((r) => r.json())
      .then((data) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))
  }, [])

  const toggleUser = (id: string) => {
    setSelectedUserIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const selectAll = () => {
    setSelectedUserIds(users.map((u) => u.id))
  }

  const addCustomName = () => {
    const name = customName.trim()
    if (!name) return
    if (customNames.includes(name)) {
      toast.info('Bu isim zaten eklendi.')
      return
    }
    setCustomNames((prev) => [...prev, name])
    setCustomName('')
  }

  const removeCustomName = (name: string) => {
    setCustomNames((prev) => prev.filter((n) => n !== name))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!periodId) {
      toast.warning('Dönem seçin.')
      return
    }
    if (selectedUserIds.length === 0 && customNames.length === 0) {
      toast.warning('En az bir personel seçin veya serbest isim ekleyin.')
      return
    }
    setSubmitting(true)
    fetch('/api/finans/bordro/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodId, userIds: selectedUserIds, customNames }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          toast.error(data.error)
          return
        }
        toast.success('Bordro taslağı oluşturuldu.')
        setSelectedUserIds([])
        setCustomNames([])
      })
      .catch(() => toast.error('Bordro oluşturulamadı.'))
      .finally(() => setSubmitting(false))
  }

  return (
    <Card>
      <Card.Body>
        <h5 className="card-title mb-3">Bordro Oluştur</h5>
        <p className="text-muted small mb-4">
          Dönem seçin; listeden personel seçebilir ve/veya istediğiniz ismi (serbest giriş) ekleyebilirsiniz.
        </p>
        <Form onSubmit={handleSubmit}>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Dönem (YYYY-MM)</Form.Label>
                <Form.Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} required>
                  <option value="">Seçin</option>
                  {periods.filter((p) => p.status !== 'CLOSED').map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.year}-{String(p.month).padStart(2, '0')}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </Col>
          </Row>
          <Form.Group className="mb-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <Form.Label className="mb-0">Personel seçimi</Form.Label>
              <Button type="button" variant="outline-secondary" size="sm" onClick={selectAll}>
                Tümünü seç
              </Button>
            </div>
            <div style={{ maxHeight: 220, overflowY: 'auto' }} className="border rounded p-2">
              {users.map((u) => (
                <Form.Check
                  key={u.id}
                  type="checkbox"
                  id={`user-${u.id}`}
                  label={[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email}
                  checked={selectedUserIds.includes(u.id)}
                  onChange={() => toggleUser(u.id)}
                />
              ))}
              {users.length === 0 && <p className="text-muted small mb-0">Personel bulunamadı.</p>}
            </div>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label className="mb-2">Serbest isimle ekle</Form.Label>
            <InputGroup>
              <Form.Control
                type="text"
                placeholder="Örn. Ahmet Yılmaz, Bayi XYZ, Danışman"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomName())}
              />
              <Button type="button" variant="outline-primary" onClick={addCustomName}>
                Ekle
              </Button>
            </InputGroup>
            {customNames.length > 0 && (
              <div className="mt-2 d-flex flex-wrap gap-2 align-items-center">
                {customNames.map((name) => (
                  <span key={name} className="badge bg-light text-dark border d-flex align-items-center gap-1">
                    {name}
                    <button
                      type="button"
                      className="btn btn-link p-0 border-0 text-danger"
                      style={{ fontSize: '0.9rem' }}
                      onClick={() => removeCustomName(name)}
                      aria-label="Kaldır"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </Form.Group>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Oluşturuluyor...' : 'Bordro taslağı oluştur'}
          </Button>
        </Form>
        <p className="text-muted small mt-3 mb-0">
          Not: Bordro oluşturma API’si (generate) henüz bağlanmadıysa bu buton hata verebilir. Önce Bordro Listesi
          ve Closing & Prim verilerini kullanarak manuel kontrol yapabilirsiniz.
        </p>
      </Card.Body>
    </Card>
  )
}
