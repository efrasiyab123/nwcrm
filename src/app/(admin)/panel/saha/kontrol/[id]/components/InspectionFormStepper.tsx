'use client'

import { useState, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { toast } from 'react-toastify'
import {
  Button,
  Card,
  CardBody,
  Col,
  Form,
  Nav,
  Row,
  Tab,
  TabContainer,
  TabContent,
  TabPane,
  Tabs,
} from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

const PropertyMapOSM = dynamic(
  () => import('@/app/(admin)/property/add/components/PropertyMapOSM'),
  { ssr: false }
)

type Room = { id: string; roomType: string; roomName: string; order: number }
type CheckItem = { id: string; roomId: string | null; itemKey: string; itemLabel: string; status: string; note: string | null }
type Media = { id: string; path: string; mediaType: string; roomId: string | null; checkItemId: string | null }

type Inspection = {
  id: string
  status: string
  identityData: Record<string, unknown> | null
  legalData: Record<string, unknown> | null
  buildingData: Record<string, unknown> | null
  systemsData: Record<string, unknown> | null
  extrasData: Record<string, unknown> | null
  resultData: Record<string, unknown> | null
  locationLat: number | null
  locationLng: number | null
  addressVerified: boolean | null
  rooms: Room[]
  checkItems: CheckItem[]
  media: Media[]
  property?: { latitude?: number | null; longitude?: number | null } | null
}

const STEPS = [
  { key: 'a', title: 'Kimlik & Konum', icon: 'solar:map-point-wave-bold-duotone' },
  { key: 'b', title: 'Tapu / Borç / Şerh', icon: 'solar:document-text-bold-duotone' },
  { key: 'c', title: 'Bina Genel', icon: 'solar:building-bold-duotone' },
  { key: 'd', title: 'Tesisat / Elektrik', icon: 'solar:plug-circle-bold-duotone' },
  { key: 'e', title: 'Oda Oda Kontrol', icon: 'solar:sofa-bold-duotone' },
  { key: 'f', title: 'Ek Alanlar', icon: 'solar:garden-bold-duotone' },
  { key: 'g', title: 'Sonuç & Öneri', icon: 'solar:checklist-bold-duotone' },
]

const YES_NO = [
  { value: 'H', label: 'Hayır' },
  { value: 'E', label: 'Evet' },
]

const TAPU_TYPES = [
  'Kat Mülkiyeti',
  'Kat İrtifakı',
  'Arsa',
  'Hisseli',
]

const ROOM_TYPES = [
  'salon',
  'mutfak',
  'yatak_odasi',
  'banyo',
  'wc',
  'koridor',
  'balkon_teras',
]

const ITEM_STATUS = [
  { value: 'NOT_CHECKED', label: 'Kontrol edilmedi' },
  { value: 'OK', label: 'Tamam' },
  { value: 'MINOR', label: 'Küçük sorun' },
  { value: 'MAJOR', label: 'Büyük sorun' },
]

const EXTRA_OPTIONS = [
  { value: 'yok', label: 'Yok' },
  { value: 'var', label: 'Var' },
  { value: 'sorun_var', label: 'Sorun var' },
]

/** Tahmini masraf metnindeki sayıları Türkçe binlik nokta ile formatlar (örn: 10000 → 10.000) */
function formatCostDots(value: string): string {
  return value.replace(/\d+/g, (m) => parseInt(m, 10).toLocaleString('tr-TR'))
}

export default function InspectionFormStepper({
  inspection,
  onSaveDraft,
}: {
  inspection: Inspection
  onSaveDraft: (updated: Inspection) => void
}) {
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [identityData, setIdentityData] = useState<Record<string, unknown>>(inspection.identityData ?? {})
  const [legalData, setLegalData] = useState<Record<string, unknown>>(inspection.legalData ?? {})
  const [buildingData, setBuildingData] = useState<Record<string, unknown>>(inspection.buildingData ?? {})
  const [systemsData, setSystemsData] = useState<Record<string, unknown>>(inspection.systemsData ?? {})
  const [extrasData, setExtrasData] = useState<Record<string, unknown>>(inspection.extrasData ?? {})
  const [resultData, setResultData] = useState<Record<string, unknown>>(inspection.resultData ?? {})
  const [locationLat, setLocationLat] = useState<number | null>(inspection.locationLat)
  const [locationLng, setLocationLng] = useState<number | null>(inspection.locationLng)
  const [addressVerified, setAddressVerified] = useState<boolean | null>(inspection.addressVerified)
  const [rooms, setRooms] = useState<Room[]>(inspection.rooms ?? [])
  const [newRoomName, setNewRoomName] = useState('')
  const [newRoomType, setNewRoomType] = useState('salon')
  const [locationLoading, setLocationLoading] = useState(false)
  const locationFromPropertyDone = useRef(false)

  // Açılışta konum yoksa ilandan (property) çek, böylece "Konum alınamadı" hatası olmaz
  useEffect(() => {
    if (locationFromPropertyDone.current) return
    const prop = inspection.property
    const hasPropCoords =
      prop &&
      prop.latitude != null &&
      prop.longitude != null &&
      Number.isFinite(prop.latitude) &&
      Number.isFinite(prop.longitude)
    const hasNoLocation =
      (inspection.locationLat == null || inspection.locationLng == null) &&
      locationLat == null &&
      locationLng == null
    if (hasPropCoords && hasNoLocation) {
      locationFromPropertyDone.current = true
      const lat = Number(prop.latitude)
      const lng = Number(prop.longitude)
      setLocationLat(lat)
      setLocationLng(lng)
      setSaving(true)
      fetch(`/api/field-inspections/${inspection.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationLat: lat, locationLng: lng }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.error) throw new Error(data.error)
          if (data.record) onSaveDraft(data.record)
        })
        .catch(() => {})
        .finally(() => setSaving(false))
    }
  }, [inspection.id, inspection.locationLat, inspection.locationLng, inspection.property, locationLat, locationLng])

  const mapCenter =
    locationLat != null && locationLng != null
      ? { lat: locationLat, lng: locationLng }
      : { lat: 41.015137, lng: 28.97953 }
  const markerPosition =
    locationLat != null && locationLng != null ? { lat: locationLat, lng: locationLng } : null

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      toast.info('Tarayıcınız konum desteklemiyor. Haritadan tıklayarak seçin.')
      return
    }
    setLocationLoading(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setLocationLat(lat)
        setLocationLng(lng)
        setSaving(true)
        fetch(`/api/field-inspections/${inspection.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locationLat: lat, locationLng: lng }),
        })
          .then((r) => r.json())
          .then((data) => {
            if (data.error) throw new Error(data.error)
            if (data.record) onSaveDraft(data.record)
            toast.success('Konum alındı ve kaydedildi')
          })
          .catch((e) => toast.error(e.message))
          .finally(() => setSaving(false))
        setLocationLoading(false)
      },
      () => {
        setLocationLoading(false)
        toast.info('Konum alınamadı. Haritada tıklayarak konumunuzu işaretleyebilirsiniz.')
      },
      { enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 }
    )
  }

  const saveLocationFromMap = (lat: number, lng: number) => {
    setLocationLat(lat)
    setLocationLng(lng)
    setSaving(true)
    fetch(`/api/field-inspections/${inspection.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationLat: lat, locationLng: lng }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (data.record) onSaveDraft(data.record)
        toast.success('Konum kaydedildi')
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const saveDraft = (payload: Record<string, unknown>) => {
    setSaving(true)
    fetch(`/api/field-inspections/${inspection.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (data.record) onSaveDraft(data.record)
        toast.success('Taslak kaydedildi')
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const addRoom = () => {
    if (!newRoomName.trim()) return
    setSaving(true)
    fetch(`/api/field-inspections/${inspection.id}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomType: newRoomType, roomName: newRoomName.trim() }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (data.room) setRooms((prev) => [...prev, data.room])
        setNewRoomName('')
        toast.success('Oda eklendi')
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const uploadFile = (file: File, meta: { checkItemId?: string; roomId?: string; itemKey?: string; category?: string }) => {
    const formData = new FormData()
    formData.append('files', file)
    return fetch('/api/upload', { method: 'POST', body: formData })
      .then((r) => r.json())
      .then((json) => {
        const url = (json as { files?: Array<{ url?: string }> }).files?.[0]?.url
        if (!url) throw new Error('Yükleme başarısız')
        return fetch(`/api/field-inspections/${inspection.id}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: url,
            mediaType: file.type.startsWith('image/') ? 'photo' : file.type === 'application/pdf' ? 'pdf' : 'photo',
            ...meta,
          }),
        })
      })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (data.media) onSaveDraft({ ...inspection, media: [...(inspection.media ?? []), data.media] } as Inspection)
        toast.success('Dosya yüklendi')
      })
  }

  const updateCheckItem = (itemId: string, status: string, note?: string | null) => {
    setSaving(true)
    fetch(`/api/field-inspections/${inspection.id}/check-items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, note }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        const items = (inspection.checkItems ?? []).map((c) =>
          c.id === itemId ? { ...c, status, note: note ?? c.note } : c
        )
        onSaveDraft({ ...inspection, checkItems: items } as Inspection)
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  const ensureRoomItems = (roomId: string) => {
    setSaving(true)
    fetch(`/api/field-inspections/${inspection.id}/check-items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomId }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        if (data.items?.length) {
          const newItems = [...(inspection.checkItems ?? []), ...(data.items ?? [])]
          onSaveDraft({ ...inspection, checkItems: newItems } as Inspection)
        }
        toast.success('Kontrol maddeleri eklendi')
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setSaving(false))
  }

  return (
    <Card className="inspection-stepper-card">
      <CardBody className="px-2 px-sm-3 py-3">
        <h5 className="mb-3">Saha kontrol formu</h5>
        <TabContainer activeKey={step} onSelect={(k) => setStep(Number(k))}>
          <Nav
            variant="pills"
            className="nav-wizard nav-wizard-primary mb-3 inspection-stepper-nav"
          >
            {STEPS.map((s, i) => (
              <Nav.Item key={s.key} className="flex-shrink-0">
                <Nav.Link eventKey={i} className="d-flex align-items-center gap-1 text-nowrap py-2 px-2 px-sm-3">
                  <span className="inspection-step-icon">
                    <IconifyIcon icon={s.icon} />
                  </span>
                  <span className="d-none d-md-inline inspection-step-title">{s.title}</span>
                  <span className="d-md-none small">{i + 1}</span>
                </Nav.Link>
              </Nav.Item>
            ))}
          </Nav>
          <TabContent>
            {/* Step A - Kimlik & Konum */}
            <TabPane eventKey={0}>
              <Row className="g-2">
                <Col md={12}>
                  <Form.Label>Konum (otomatik alınır, girmeniz zorunlu değil)</Form.Label>
                  <div className="d-flex gap-2 align-items-center flex-wrap">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline-primary"
                      onClick={fetchLocation}
                      disabled={locationLoading || saving}
                    >
                      {locationLoading ? (
                        <>
                          <span className="spinner-border spinner-border-sm me-1" />
                          Alınıyor...
                        </>
                      ) : (
                        <>
                          <IconifyIcon icon="solar:map-point-wave-bold" className="me-1" />
                          Konumu al
                        </>
                      )}
                    </Button>
                    {(locationLat != null || locationLng != null) && (
                      <span className="text-muted small">
                        Enlem: {locationLat?.toFixed(5)} / Boylam: {locationLng?.toFixed(5)}
                      </span>
                    )}
                  </div>
                </Col>
                <Col md={12}>
                  <p className="text-muted small mb-2">
                    <strong>Burası mı?</strong> Haritada tıklayarak konumunuzu işaretleyin veya &quot;Konumu al&quot; ile GPS kullanın.
                  </p>
                  <div className="border rounded overflow-hidden position-relative inspection-map-wrap">
                    <PropertyMapOSM
                      center={mapCenter}
                      markerPosition={markerPosition}
                      height={220}
                      className="w-100"
                      onMapClick={(lat, lng) => saveLocationFromMap(lat, lng)}
                    />
                  </div>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Enlem (opsiyonel, düzeltme)</Form.Label>
                    <Form.Control
                      type="number"
                      step="any"
                      placeholder="Örn: 41.0082"
                      value={locationLat ?? ''}
                      onChange={(e) => setLocationLat(e.target.value ? Number(e.target.value) : null)}
                    />
                  </Form.Group>
                </Col>
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Boylam (opsiyonel, düzeltme)</Form.Label>
                    <Form.Control
                      type="number"
                      step="any"
                      placeholder="Örn: 28.9784"
                      value={locationLng ?? ''}
                      onChange={(e) => setLocationLng(e.target.value ? Number(e.target.value) : null)}
                    />
                  </Form.Group>
                </Col>
                <Col md={12}>
                  <Form.Group>
                    <Form.Label>Adres doğruluğu</Form.Label>
                    <Form.Select
                      value={addressVerified === null ? '' : addressVerified ? 'E' : 'H'}
                      onChange={(e) => {
                        const v = e.target.value
                        setAddressVerified(v === '' ? null : v === 'E')
                      }}
                    >
                      <option value="">Seçiniz</option>
                      <option value="E">Doğru</option>
                      <option value="H">Yanlış</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={12}>
                  <Form.Group>
                    <Form.Label>Bina girişi fotoğrafı (zorunlu)</Form.Label>
                    <input
                      type="file"
                      accept="image/*"
                      className="form-control"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) uploadFile(f, { category: 'identity' })
                      }}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <Button
                className="mt-2"
                variant="primary"
                onClick={() =>
                  saveDraft({
                    identityData: { ...identityData, addressVerifiedNote: (identityData as { addressVerifiedNote?: string }).addressVerifiedNote },
                    locationLat,
                    locationLng,
                    addressVerified,
                  })
                }
                disabled={saving}
              >
                Taslak kaydet
              </Button>
            </TabPane>

            {/* Step B - Tapu / Borç / Şerh */}
            <TabPane eventKey={1}>
              <Row className="g-2">
                <Col md={6}>
                  <Form.Label>Tapu türü</Form.Label>
                  <Form.Select
                    value={(legalData.tapuType as string) ?? ''}
                    onChange={(e) => setLegalData((p) => ({ ...p, tapuType: e.target.value }))}
                  >
                    <option value="">Seçiniz</option>
                    {TAPU_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col md={6}>
                  <Form.Label>Ada / Parsel / Bağımsız bölüm</Form.Label>
                  <Form.Control
                    value={(legalData.adaParsel as string) ?? ''}
                    onChange={(e) => setLegalData((p) => ({ ...p, adaParsel: e.target.value }))}
                    placeholder="İç kullanım"
                  />
                </Col>
                {[
                  { key: 'hasIpotek', label: 'İpotek var mı?' },
                  { key: 'hasHaciz', label: 'Haciz var mı?' },
                  { key: 'hasIntifa', label: 'İntifa var mı?' },
                  { key: 'aileKonutuSerhiVar', label: 'Aile konutu şerhi var mı?' },
                  { key: 'belediyeBorcuVar', label: 'Belediye borcu var mı?' },
                  { key: 'aidatBorcuVar', label: 'Aidat borcu var mı?' },
                ].map(({ key, label }) => (
                  <Col md={6} key={key}>
                    <Form.Label>{label}</Form.Label>
                    <Form.Select
                      value={(legalData[key] as string) ?? 'H'}
                      onChange={(e) => setLegalData((p) => ({ ...p, [key]: e.target.value }))}
                    >
                      {YES_NO.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </Form.Select>
                  </Col>
                ))}
                <Col md={12}>
                  <Form.Label>Borç/Şerh &quot;Var&quot; ise belge yükleyin (foto/PDF)</Form.Label>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    className="form-control"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) uploadFile(f, { category: 'legal' })
                    }}
                  />
                </Col>
              </Row>
              <Button className="mt-2" variant="primary" onClick={() => saveDraft({ legalData })} disabled={saving}>
                Taslak kaydet
              </Button>
            </TabPane>

            {/* Step C - Bina */}
            <TabPane eventKey={2}>
              <Row className="g-2">
                <Col md={4}>
                  <Form.Label>Bina yaşı</Form.Label>
                  <Form.Control
                    type="number"
                    value={(buildingData.buildingAge as number) ?? ''}
                    onChange={(e) => setBuildingData((p) => ({ ...p, buildingAge: e.target.value ? Number(e.target.value) : null }))}
                  />
                </Col>
                <Col md={4}>
                  <Form.Label>Kat sayısı</Form.Label>
                  <Form.Control
                    type="number"
                    value={(buildingData.totalFloors as number) ?? ''}
                    onChange={(e) => setBuildingData((p) => ({ ...p, totalFloors: e.target.value ? Number(e.target.value) : null }))}
                  />
                </Col>
                <Col md={4}>
                  <Form.Label>Asansör var mı?</Form.Label>
                  <Form.Select
                    value={(buildingData.hasElevator as string) ?? 'H'}
                    onChange={(e) => setBuildingData((p) => ({ ...p, hasElevator: e.target.value }))}
                  >
                    {YES_NO.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                </Col>
                {[
                  { key: 'facadeCrack', label: 'Dış cephe çatlak?' },
                  { key: 'roofWaterStain', label: 'Çatı/teras su izi?' },
                  { key: 'commonAreaHumidity', label: 'Ortak alan rutubet?' },
                ].map(({ key, label }) => (
                  <Col md={6} key={key}>
                    <Form.Label>{label}</Form.Label>
                    <Form.Select
                      value={(buildingData[key] as string) ?? 'H'}
                      onChange={(e) => setBuildingData((p) => ({ ...p, [key]: e.target.value }))}
                    >
                      {YES_NO.map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </Form.Select>
                  </Col>
                ))}
              </Row>
              <Button className="mt-2" variant="primary" onClick={() => saveDraft({ buildingData })} disabled={saving}>
                Taslak kaydet
              </Button>
            </TabPane>

            {/* Step D - Tesisat: Evet/Hayır, Evet ise metin + foto */}
            <TabPane eventKey={3}>
              <Row className="g-2">
                <Col md={12}>
                  <Form.Label>Elektrik: sigorta kutusu, prizler, kaçak akım rölesi — Sorun var mı?</Form.Label>
                  <Form.Select
                    value={(systemsData.electricIssue as string) ?? 'H'}
                    onChange={(e) => setSystemsData((p) => ({ ...p, electricIssue: e.target.value }))}
                    className="mb-2"
                  >
                    {YES_NO.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {(systemsData.electricIssue as string) === 'E' && (
                    <>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={(systemsData.electricNote as string) ?? ''}
                        onChange={(e) => setSystemsData((p) => ({ ...p, electricNote: e.target.value }))}
                        placeholder="Açıklama (zorunlu)"
                        className="mb-2"
                      />
                      <Form.Label className="small">Fotoğraf (zorunlu)</Form.Label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'systems_electric' })
                        }}
                      />
                    </>
                  )}
                </Col>
                <Col md={12}>
                  <Form.Label>Su / Tesisat — Sorun var mı?</Form.Label>
                  <Form.Select
                    value={(systemsData.plumbingIssue as string) ?? 'H'}
                    onChange={(e) => setSystemsData((p) => ({ ...p, plumbingIssue: e.target.value }))}
                    className="mb-2"
                  >
                    {YES_NO.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {(systemsData.plumbingIssue as string) === 'E' && (
                    <>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={(systemsData.plumbingNote as string) ?? ''}
                        onChange={(e) => setSystemsData((p) => ({ ...p, plumbingNote: e.target.value }))}
                        placeholder="Açıklama (zorunlu)"
                        className="mb-2"
                      />
                      <Form.Label className="small">Fotoğraf (zorunlu)</Form.Label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'systems_plumbing' })
                        }}
                      />
                    </>
                  )}
                </Col>
                <Col md={12}>
                  <Form.Label>Isıtma / Kombi / Klima — Sorun var mı?</Form.Label>
                  <Form.Select
                    value={(systemsData.heatingIssue as string) ?? 'H'}
                    onChange={(e) => setSystemsData((p) => ({ ...p, heatingIssue: e.target.value }))}
                    className="mb-2"
                  >
                    {YES_NO.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {(systemsData.heatingIssue as string) === 'E' && (
                    <>
                      <Form.Control
                        as="textarea"
                        rows={2}
                        value={(systemsData.heatingNote as string) ?? ''}
                        onChange={(e) => setSystemsData((p) => ({ ...p, heatingNote: e.target.value }))}
                        placeholder="Açıklama (zorunlu)"
                        className="mb-2"
                      />
                      <Form.Label className="small">Fotoğraf (zorunlu)</Form.Label>
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'systems_heating' })
                        }}
                      />
                    </>
                  )}
                </Col>
              </Row>
              <Button className="mt-2" variant="primary" onClick={() => saveDraft({ systemsData })} disabled={saving}>
                Taslak kaydet
              </Button>
            </TabPane>

            {/* Step E - Oda oda */}
            <TabPane eventKey={4}>
              <div className="mb-3">
                <Form.Label>Yeni oda ekle</Form.Label>
                <div className="d-flex gap-2">
                  <Form.Select
                    value={newRoomType}
                    onChange={(e) => setNewRoomType(e.target.value)}
                    style={{ width: 140 }}
                  >
                    {ROOM_TYPES.map((t) => (
                      <option key={t} value={t}>{t.replace('_', ' ')}</option>
                    ))}
                  </Form.Select>
                  <Form.Control
                    placeholder="Oda adı (örn: Yatak Odası 1)"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    style={{ maxWidth: 220 }}
                  />
                  <Button size="sm" variant="primary" onClick={addRoom} disabled={saving}>
                    Ekle
                  </Button>
                </div>
              </div>
              {rooms.map((room) => {
                const roomItems = (inspection.checkItems ?? []).filter((c) => c.roomId === room.id)
                const needInit = roomItems.length === 0
                return (
                  <Card key={room.id} className="mb-2">
                    <CardBody className="py-2">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <strong>{room.roomName}</strong>
                        {needInit && (
                          <Button
                            size="sm"
                            variant="outline-primary"
                            onClick={() => ensureRoomItems(room.id)}
                            disabled={saving}
                          >
                            Kontrol maddelerini oluştur
                          </Button>
                        )}
                      </div>
                      {roomItems.map((item) => (
                        <div key={item.id} className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                          <span className="small text-muted" style={{ minWidth: 140 }}>{item.itemLabel}</span>
                          <Form.Select
                            size="sm"
                            style={{ width: 140 }}
                            value={item.status}
                            onChange={(e) => updateCheckItem(item.id, e.target.value)}
                          >
                            {ITEM_STATUS.map((s) => (
                              <option key={s.value} value={s.value}>{s.label}</option>
                            ))}
                          </Form.Select>
                          <Form.Control
                            size="sm"
                            placeholder="Not"
                            style={{ width: 160 }}
                            value={item.note ?? ''}
                            onChange={(e) => updateCheckItem(item.id, item.status, e.target.value)}
                          />
                          {(item.status === 'MINOR' || item.status === 'MAJOR') && (
                            <input
                              type="file"
                              accept="image/*"
                              className="form-control form-control-sm"
                              style={{ width: 120 }}
                              onChange={(e) => {
                                const f = e.target.files?.[0]
                                if (f) uploadFile(f, { checkItemId: item.id, roomId: room.id })
                              }}
                            />
                          )}
                        </div>
                      ))}
                    </CardBody>
                  </Card>
                )
              })}
              {rooms.length === 0 && (
                <p className="text-muted">Önce yukarıdan oda ekleyin.</p>
              )}
            </TabPane>

            {/* Step F - Ek alanlar: Havuz, Bahçe, Garaj ayrı — Yok / Var / Sorun var */}
            <TabPane eventKey={5}>
              <Row className="g-2">
                <Col md={12}>
                  <Form.Label>Havuz</Form.Label>
                  <Form.Select
                    value={(extrasData.havuz as string) ?? 'yok'}
                    onChange={(e) => setExtrasData((p) => ({ ...p, havuz: e.target.value }))}
                  >
                    {EXTRA_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {((extrasData.havuz as string) === 'var' || (extrasData.havuz as string) === 'sorun_var') && (
                    <div className="mt-2">
                      <Form.Control
                        as="textarea"
                        rows={1}
                        value={(extrasData.havuzNote as string) ?? ''}
                        onChange={(e) => setExtrasData((p) => ({ ...p, havuzNote: e.target.value }))}
                        placeholder="Açıklama"
                        className="mb-1"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'extras_havuz' })
                        }}
                      />
                    </div>
                  )}
                </Col>
                <Col md={12}>
                  <Form.Label>Bahçe</Form.Label>
                  <Form.Select
                    value={(extrasData.bahce as string) ?? 'yok'}
                    onChange={(e) => setExtrasData((p) => ({ ...p, bahce: e.target.value }))}
                  >
                    {EXTRA_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {((extrasData.bahce as string) === 'var' || (extrasData.bahce as string) === 'sorun_var') && (
                    <div className="mt-2">
                      <Form.Control
                        as="textarea"
                        rows={1}
                        value={(extrasData.bahceNote as string) ?? ''}
                        onChange={(e) => setExtrasData((p) => ({ ...p, bahceNote: e.target.value }))}
                        placeholder="Açıklama"
                        className="mb-1"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'extras_bahce' })
                        }}
                      />
                    </div>
                  )}
                </Col>
                <Col md={12}>
                  <Form.Label>Garaj / Depo</Form.Label>
                  <Form.Select
                    value={(extrasData.garaj as string) ?? 'yok'}
                    onChange={(e) => setExtrasData((p) => ({ ...p, garaj: e.target.value }))}
                  >
                    {EXTRA_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </Form.Select>
                  {((extrasData.garaj as string) === 'var' || (extrasData.garaj as string) === 'sorun_var') && (
                    <div className="mt-2">
                      <Form.Control
                        as="textarea"
                        rows={1}
                        value={(extrasData.garajNote as string) ?? ''}
                        onChange={(e) => setExtrasData((p) => ({ ...p, garajNote: e.target.value }))}
                        placeholder="Açıklama"
                        className="mb-1"
                      />
                      <input
                        type="file"
                        accept="image/*"
                        className="form-control form-control-sm"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) uploadFile(f, { category: 'extras_garaj' })
                        }}
                      />
                    </div>
                  )}
                </Col>
              </Row>
              <Button className="mt-2" variant="primary" onClick={() => saveDraft({ extrasData })} disabled={saving}>
                Taslak kaydet
              </Button>
            </TabPane>

            {/* Step G - Sonuç */}
            <TabPane eventKey={6}>
              <Row className="g-2">
                <Col md={6}>
                  <Form.Label>Genel değerlendirme</Form.Label>
                  <Form.Select
                    value={(resultData.generalAssessment as string) ?? ''}
                    onChange={(e) => setResultData((p) => ({ ...p, generalAssessment: e.target.value }))}
                  >
                    <option value="">Seçiniz</option>
                    <option value="Çok iyi">Çok iyi</option>
                    <option value="İyi">İyi</option>
                    <option value="Orta">Orta</option>
                    <option value="Sorunlu">Sorunlu</option>
                  </Form.Select>
                </Col>
                <Col md={6}>
                  <Form.Label>Satışa uygun mu?</Form.Label>
                  <Form.Select
                    value={(resultData.suitableForSale as boolean) === true ? 'E' : (resultData.suitableForSale as boolean) === false ? 'H' : ''}
                    onChange={(e) => {
                      const v = e.target.value
                      setResultData((p) => ({ ...p, suitableForSale: v === 'E' ? true : v === 'H' ? false : null }))
                    }}
                  >
                    <option value="">Seçiniz</option>
                    <option value="E">Evet</option>
                    <option value="H">Hayır</option>
                  </Form.Select>
                </Col>
                <Col md={12}>
                  <Form.Label>Tahmini masraf aralığı (opsiyonel, sayılar otomatik noktalı yazılır)</Form.Label>
                  <Form.Control
                    value={(resultData.estimatedCostRange as string) ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value
                      setResultData((p) => ({ ...p, estimatedCostRange: raw }))
                    }}
                    onBlur={(e) => {
                      const v = (e.target.value as string).trim()
                      if (v && /\d/.test(v)) {
                        const formatted = formatCostDots(v)
                        setResultData((p) => ({ ...p, estimatedCostRange: formatted }))
                      }
                    }}
                    placeholder="Örn: 10000 - 25000 TL (kaydedince 10.000 - 25.000 olur)"
                  />
                </Col>
                <Col md={12}>
                  <Form.Label>Personel notu</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    value={(resultData.staffNote as string) ?? ''}
                    onChange={(e) => setResultData((p) => ({ ...p, staffNote: e.target.value }))}
                  />
                </Col>
              </Row>
              <Button className="mt-2" variant="primary" onClick={() => saveDraft({ resultData })} disabled={saving}>
                Taslak kaydet
              </Button>
            </TabPane>
          </TabContent>
        </TabContainer>

        <div className="d-flex justify-content-between mt-3">
          <Button
            variant="soft-secondary"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
          >
            Önceki
          </Button>
          <Button
            variant="primary"
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            disabled={step === STEPS.length - 1}
          >
            Sonraki
          </Button>
        </div>
      </CardBody>
    </Card>
  )
}
