'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Button, Card, CardBody, Col, Form, Row } from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import { toast } from 'react-toastify'

type Vehicle = {
  id: string
  plate: string
  brand: string | null
  model: string | null
  handovers: { id: string; userId: string; takenAt: string; noteOnTake: string | null; kmOnTake: number | null }[]
}

type Handover = {
  id: string
  vehicleId: string
  userId: string
  takenAt: string
  returnedAt: string | null
  noteOnTake: string | null
  kmOnTake: number | null
  returnPhotoPath: string | null
  vehicle: { id: string; plate: string; brand: string | null; model: string | null }
}

type User = { id: string; email: string; firstName: string | null; lastName: string | null }

function formatDate(s: string) {
  return new Date(s).toLocaleString('tr-TR')
}

const CONDITION_OPTIONS = ['İyi', 'Normal', 'Hasarlı', 'Küçük hasar', 'Diğer']
const DAMAGE_CONDITIONS = ['Hasarlı', 'Küçük hasar', 'Diğer']
const PHOTO_REQUIRED_CONDITIONS = ['Hasarlı', 'Küçük hasar']

export default function VehicleHandoverView() {
  const searchParams = useSearchParams()
  const preselectedVehicleId = searchParams.get('vehicleId')

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [openHandovers, setOpenHandovers] = useState<Handover[]>([])
  const [users, setUsers] = useState<User[]>([])

  const [loading, setLoading] = useState(true)

  const [takeVehicleId, setTakeVehicleId] = useState('')
  const [takeKm, setTakeKm] = useState('')
  const [takeNote, setTakeNote] = useState('')
  const [takeSaving, setTakeSaving] = useState(false)

  const [returnHandoverId, setReturnHandoverId] = useState('')
  const [returnNote, setReturnNote] = useState('')
  const [returnCondition, setReturnCondition] = useState('')
  const [returnKm, setReturnKm] = useState('')
  const [returnPhotoFile, setReturnPhotoFile] = useState<File | null>(null)
  const [returnSaving, setReturnSaving] = useState(false)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      fetch('/api/profile').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/vehicles').then((r) => r.json()),
      fetch('/api/vehicles/handovers?onlyOpen=true').then((r) => r.json()),
      fetch('/api/users').then((r) => r.json()),
    ])
      .then(([profile, vList, hList, uList]) => {
        if (profile?.id) {
          setCurrentUser({
            id: profile.id,
            email: profile.email,
            firstName: profile.firstName ?? null,
            lastName: profile.lastName ?? null,
          })
        }
        if (Array.isArray(vList)) setVehicles(vList)
        if (Array.isArray(hList)) setOpenHandovers(hList)
        if (Array.isArray(uList)) setUsers(uList)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (preselectedVehicleId) setTakeVehicleId(preselectedVehicleId)
  }, [preselectedVehicleId])

  const availableVehicles = vehicles.filter((v) => !v.handovers?.length)
  const userName = (userId: string) => {
    const u = users.find((x) => x.id === userId)
    return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : userId
  }

  const handleTake = () => {
    if (!currentUser) {
      toast.warning('Oturum açmanız gerekir')
      return
    }
    if (!takeVehicleId) {
      toast.warning('Araç seçin')
      return
    }
    setTakeSaving(true)
    fetch('/api/vehicles/handovers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vehicleId: takeVehicleId,
        userId: currentUser.id,
        noteOnTake: takeNote.trim() || undefined,
        kmOnTake: takeKm.trim() ? Number(takeKm) : undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Araç teslim alındı')
        setTakeVehicleId('')
        setTakeKm('')
        setTakeNote('')
        setTakeSaving(false)
        return Promise.all([
          fetch('/api/vehicles').then((r) => r.json()),
          fetch('/api/vehicles/handovers?onlyOpen=true').then((r) => r.json()),
        ])
      })
      .then(([vList, hList]) => {
        if (Array.isArray(vList)) setVehicles(vList)
        if (Array.isArray(hList)) setOpenHandovers(hList)
      })
      .catch((e) => {
        toast.error(e.message)
        setTakeSaving(false)
      })
  }

  const handleReturn = async () => {
    if (!returnHandoverId) {
      toast.warning('Teslim edilecek kaydı seçin')
      return
    }
    if (PHOTO_REQUIRED_CONDITIONS.includes(returnCondition) && !returnPhotoFile) {
      toast.warning('Hasarlı veya küçük hasar seçildiğinde teslim fotoğrafı yükleyin')
      return
    }
    let returnPhotoPath: string | undefined
    if (returnPhotoFile) {
      const fd = new FormData()
      fd.append('file', returnPhotoFile)
      const up = await fetch('/api/upload', { method: 'POST', body: fd })
      const upData = await up.json()
      if (upData.error || !upData.files?.[0]?.url) {
        toast.error(upData.error || 'Fotoğraf yüklenemedi')
        return
      }
      returnPhotoPath = upData.files[0].url
    }
    setReturnSaving(true)
    fetch(`/api/vehicles/handovers/${returnHandoverId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        noteOnReturn: returnNote.trim() || undefined,
        conditionOnReturn: returnCondition.trim() || undefined,
        kmOnReturn: returnKm.trim() ? Number(returnKm) : undefined,
        returnPhotoPath: returnPhotoPath || undefined,
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        toast.success('Araç teslim edildi')
        setReturnHandoverId('')
        setReturnNote('')
        setReturnCondition('')
        setReturnKm('')
        setReturnPhotoFile(null)
        setReturnSaving(false)
        return Promise.all([
          fetch('/api/vehicles').then((r) => r.json()),
          fetch('/api/vehicles/handovers?onlyOpen=true').then((r) => r.json()),
        ])
      })
      .then(([vList, hList]) => {
        if (Array.isArray(vList)) setVehicles(vList)
        if (Array.isArray(hList)) setOpenHandovers(hList)
      })
      .catch((e) => {
        toast.error(e.message)
        setReturnSaving(false)
      })
  }

  if (loading) {
    return (
      <Card>
        <CardBody className="text-center py-5">
          <div className="spinner-border text-primary" role="status" />
          <p className="mt-2 mb-0 text-muted">Yükleniyor...</p>
        </CardBody>
      </Card>
    )
  }

  return (
    <>
      <div className="alert alert-info d-flex align-items-start mb-3">
        <IconifyIcon icon="solar:info-circle-bold" className="fs-24 me-2 flex-shrink-0" />
        <div>
          <strong>Mobil uygulama entegrasyonu</strong>
          <p className="mb-0 mt-1 small">
            İleride mobil uygulama ile araç alındığında personel telefonu eşlenip haritada gösterilebilecek;
            aracın o süre içinde kimde ve nerede olduğu takip edilebilecek.
          </p>
        </div>
      </div>

      <Row>
        <Col lg={6}>
          <Card className="mb-3">
            <CardBody>
              <h5 className="mb-3">
                <IconifyIcon icon="solar:key-bold" className="me-1" />
                Araç al
              </h5>
              <p className="text-muted small mb-3">
                Araç sizin adınıza teslim alınacak. Araç ve alış km bilgisini girin.
              </p>
              {!currentUser && (
                <div className="alert alert-warning mb-3 py-2 small">
                  Araç almak için oturum açmanız gerekir.
                </div>
              )}
              <Form.Group className="mb-2">
                <Form.Label>Araç (plaka)</Form.Label>
                <Form.Select
                  value={takeVehicleId}
                  onChange={(e) => setTakeVehicleId(e.target.value)}
                  disabled={!currentUser}
                >
                  <option value="">Seçiniz</option>
                  {availableVehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plate} {[v.brand, v.model].filter(Boolean).join(' ') && `– ${[v.brand, v.model].filter(Boolean).join(' ')}`}
                    </option>
                  ))}
                  {availableVehicles.length === 0 && (
                    <option disabled>Tüm araçlar personelde</option>
                  )}
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>Km (alış)</Form.Label>
                <Form.Control
                  type="number"
                  value={takeKm}
                  onChange={(e) => setTakeKm(e.target.value)}
                  placeholder="Örn: 125000"
                  disabled={!currentUser}
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Not (opsiyonel)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={takeNote}
                  onChange={(e) => setTakeNote(e.target.value)}
                  placeholder="Örn: Kadıköy saha için"
                  disabled={!currentUser}
                />
              </Form.Group>
              <Button
                variant="primary"
                onClick={handleTake}
                disabled={takeSaving || !currentUser || !takeVehicleId}
              >
                {takeSaving ? 'Kaydediliyor...' : 'Araç teslim al'}
              </Button>
            </CardBody>
          </Card>
        </Col>

        <Col lg={6}>
          <Card className="mb-3">
            <CardBody>
              <h5 className="mb-3">
                <IconifyIcon icon="solar:key-minimalistic-square-2-bold" className="me-1" />
                Araç teslim et
              </h5>
              <p className="text-muted small mb-3">
                Personel aracı iade ederken ilgili kaydı seçin; teslim durumu ve km (opsiyonel) girin.
              </p>
              <Form.Group className="mb-2">
                <Form.Label>Teslim edilecek kayıt</Form.Label>
                <Form.Select
                  value={returnHandoverId}
                  onChange={(e) => setReturnHandoverId(e.target.value)}
                >
                  <option value="">Seçiniz</option>
                  {openHandovers.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.vehicle.plate} – {userName(h.userId)}
                      {h.kmOnTake != null ? ` – ${h.kmOnTake} km` : ''} (alış: {formatDate(h.takenAt)})
                    </option>
                  ))}
                  {openHandovers.length === 0 && (
                    <option disabled>Teslim alınmış araç yok</option>
                  )}
                </Form.Select>
              </Form.Group>
              <Form.Group className="mb-2">
                <Form.Label>Teslim durumu (opsiyonel)</Form.Label>
                <Form.Select
                  value={returnCondition}
                  onChange={(e) => {
                    setReturnCondition(e.target.value)
                    if (!DAMAGE_CONDITIONS.includes(e.target.value)) setReturnPhotoFile(null)
                  }}
                >
                  <option value="">Seçiniz</option>
                  {CONDITION_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Form.Select>
              </Form.Group>
              {DAMAGE_CONDITIONS.includes(returnCondition) && (
                <Form.Group className="mb-2">
                  <Form.Label>Teslim fotoğrafı (hasar) *</Form.Label>
                  <Form.Control
                    type="file"
                    accept="image/*"
                    onChange={(e) => setReturnPhotoFile((e.target as HTMLInputElement).files?.[0] ?? null)}
                  />
                  {returnPhotoFile && (
                    <small className="text-muted d-block mt-1">{returnPhotoFile.name}</small>
                  )}
                </Form.Group>
              )}
              <Form.Group className="mb-2">
                <Form.Label>Km (opsiyonel)</Form.Label>
                <Form.Control
                  type="number"
                  value={returnKm}
                  onChange={(e) => setReturnKm(e.target.value)}
                  placeholder="Örn: 125000"
                />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>Not (opsiyonel)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={2}
                  value={returnNote}
                  onChange={(e) => setReturnNote(e.target.value)}
                  placeholder="Örn: Sorunsuz iade"
                />
              </Form.Group>
              <Button
                variant="success"
                onClick={handleReturn}
                disabled={returnSaving || !returnHandoverId}
              >
                {returnSaving ? 'Kaydediliyor...' : 'Araç teslim et'}
              </Button>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Card>
        <CardBody>
          <h6 className="mb-2">Şu an personelde olan araçlar</h6>
          {openHandovers.length === 0 ? (
            <p className="text-muted mb-0">Tüm araçlar depoda.</p>
          ) : (
            <ul className="mb-0 ps-3">
              {openHandovers.map((h) => (
                <li key={h.id}>
                  <strong>{h.vehicle.plate}</strong> {[h.vehicle.brand, h.vehicle.model].filter(Boolean).join(' ')}
                  {' – '}
                  {userName(h.userId)}
                  {h.kmOnTake != null ? ` – ${h.kmOnTake} km` : ''} (alış: {formatDate(h.takenAt)})
                </li>
              ))}
            </ul>
          )}
          <Link href="/panel/saha/arac-listesi" className="d-inline-block mt-2">
            <Button variant="soft-secondary" size="sm">
              <IconifyIcon icon="solar:arrow-left-outline" className="me-1" />
              Araç listesine dön
            </Button>
          </Link>
        </CardBody>
      </Card>
    </>
  )
}
