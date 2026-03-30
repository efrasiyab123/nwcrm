'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Badge, Button, Card, CardBody, Form, Modal, Table } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { toast } from 'react-toastify'

type Handover = {
  id: string
  userId: string
  takenAt: string
  returnedAt: string | null
  noteOnTake: string | null
}

type Vehicle = {
  id: string
  plate: string
  brand: string | null
  model: string | null
  description: string | null
  handovers: Handover[]
}

function formatDate(s: string) {
  return new Date(s).toLocaleString('tr-TR')
}

export default function VehicleListView() {
  const [list, setList] = useState<Vehicle[]>([])
  const [users, setUsers] = useState<{ id: string; email: string; firstName: string | null; lastName: string | null }[]>([])
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [saving, setSaving] = useState(false)
  const [newPlate, setNewPlate] = useState('')
  const [newBrand, setNewBrand] = useState('')
  const [newModel, setNewModel] = useState('')

  const load = () => {
    setLoading(true)
    Promise.all([
      fetch('/api/vehicles').then((r) => r.json()),
      fetch('/api/users').then((r) => r.json()),
    ])
      .then(([vehicles, usersData]) => {
        if (Array.isArray(vehicles)) setList(vehicles)
        if (Array.isArray(usersData)) setUsers(usersData)
      })
      .catch(() => toast.error('Veriler yüklenemedi'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const handleAdd = () => {
    if (!newPlate.trim()) {
      toast.warning('Plaka girin')
      return
    }
    setSaving(true)
    fetch('/api/vehicles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plate: newPlate.trim(),
        brand: newBrand.trim() || undefined,
        model: newModel.trim() || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Araç eklendi')
        setShowAdd(false)
        setNewPlate('')
        setNewBrand('')
        setNewModel('')
        load()
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const userName = (userId: string) => {
    const u = users.find((x) => x.id === userId)
    return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : userId
  }

  return (
    <>
      <Card>
        <CardBody>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h5 className="card-title mb-0">Şirket araçları</h5>
            <div className="d-flex gap-2">
              <Button variant="soft-primary" size="sm" onClick={() => setShowAdd(true)}>
                <IconifyIcon icon="solar:add-circle-bold" className="me-1" />
                Araç ekle
              </Button>
              <Link href="/panel/saha/arac-islem">
                <Button variant="primary" size="sm">
                  <IconifyIcon icon="solar:key-bold" className="me-1" />
                  Araç al / Teslim et
                </Button>
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status" />
              <p className="mt-2 mb-0 text-muted">Yükleniyor...</p>
            </div>
          ) : (
            <div className="table-responsive">
              <Table hover className="table-centered mb-0">
                <thead>
                  <tr>
                    <th>Plaka</th>
                    <th>Marka / Model</th>
                    <th>Durum</th>
                    <th>Kimde</th>
                    <th>Alış tarihi</th>
                    <th className="text-end">İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {list.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center text-muted py-4">
                        Henüz araç yok. &quot;Araç ekle&quot; ile ekleyebilirsiniz.
                      </td>
                    </tr>
                  ) : (
                    list.map((v) => {
                      const open = v.handovers?.[0]
                      const isOut = !!open
                      return (
                        <tr key={v.id}>
                          <td className="fw-medium">{v.plate}</td>
                          <td>
                            {[v.brand, v.model].filter(Boolean).join(' ') || '—'}
                          </td>
                          <td>
                            <Badge bg={isOut ? 'warning' : 'success'}>
                              {isOut ? 'Personelde' : 'Depoda'}
                            </Badge>
                          </td>
                          <td>{isOut ? userName(open.userId) : '—'}</td>
                          <td>{isOut ? formatDate(open.takenAt) : '—'}</td>
                          <td className="text-end">
                            <Link href={`/panel/saha/arac-islem?vehicleId=${v.id}`}>
                              <Button variant="soft-primary" size="sm">
                                İşlem
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </Table>
            </div>
          )}
        </CardBody>
      </Card>

      <Modal show={showAdd} onHide={() => setShowAdd(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Yeni araç ekle</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-2">
            <Form.Label>Plaka *</Form.Label>
            <Form.Control
              value={newPlate}
              onChange={(e) => setNewPlate(e.target.value)}
              placeholder="34 ABC 123"
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Marka</Form.Label>
            <Form.Control
              value={newBrand}
              onChange={(e) => setNewBrand(e.target.value)}
              placeholder="Örn. Ford, Fiat"
            />
          </Form.Group>
          <Form.Group className="mb-2">
            <Form.Label>Model</Form.Label>
            <Form.Control
              value={newModel}
              onChange={(e) => setNewModel(e.target.value)}
              placeholder="Örn. Fiesta, Egea"
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowAdd(false)}>
            İptal
          </Button>
          <Button variant="primary" onClick={handleAdd} disabled={saving}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
