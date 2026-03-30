'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'react-toastify'
import {
  Badge,
  Button,
  Card,
  CardBody,
  Col,
  Row,
  Form,
  ListGroup,
} from 'react-bootstrap'
import IconifyIcon from '@/components/wrappers/IconifyIcon'
import InspectionFormStepper from './InspectionFormStepper'

type UserOption = { id: string; email: string; firstName: string | null; lastName: string | null }

type Property = {
  id: string
  title: string
  city: string | null
  district: string | null
  neighborhood: string | null
  address: string | null
  status: string
  latitude?: number | null
  longitude?: number | null
}

type Alert = { id: string; type: string; severity: string; message: string; isResolved: boolean }
type Room = { id: string; roomType: string; roomName: string; order: number }
type Media = { id: string; path: string; mediaType: string; caption: string | null; roomId: string | null; checkItemId: string | null; category?: string | null }
type CheckItem = { id: string; roomId: string | null; category: string; itemKey: string; itemLabel: string; status: string; note: string | null }

type Inspection = {
  id: string
  propertyId: string
  status: string
  assignedTo: string | null
  requestedBy: string | null
  approvedBy: string | null
  startedAt: string | null
  completedAt: string | null
  approvedAt: string | null
  locationLat: number | null
  locationLng: number | null
  addressVerified: boolean | null
  identityData: Record<string, unknown> | null
  legalData: Record<string, unknown> | null
  buildingData: Record<string, unknown> | null
  systemsData: Record<string, unknown> | null
  extrasData: Record<string, unknown> | null
  resultData: Record<string, unknown> | null
  totalIssuesCount: number
  riskScore: number
  riskLevel: string
  debtFlag: boolean
  lienFlag: boolean
  legalFlag: boolean
  publishReady: boolean
  requiresExtraApproval: boolean
  createdAt: string
  property: Property | null
  rooms: Room[]
  checkItems: CheckItem[]
  media: Media[]
  alerts: Alert[]
  publicReport?: { publicSlug: string } | null
}

const statusLabels: Record<string, string> = {
  NOT_REQUESTED: 'Talep yok',
  REQUESTED: 'Talep edildi',
  ASSIGNED: 'Atandı',
  IN_PROGRESS: 'Devam ediyor',
  NEEDS_INFO: 'Eksik bilgi',
  COMPLETED: 'Tamamlandı',
  APPROVED: 'Onaylandı',
  REJECTED: 'Reddedildi',
}

const statusVariant: Record<string, string> = {
  REQUESTED: 'info',
  ASSIGNED: 'primary',
  IN_PROGRESS: 'warning',
  NEEDS_INFO: 'warning',
  COMPLETED: 'success',
  APPROVED: 'success',
  REJECTED: 'danger',
}

/** Tamamlanma için zorunlu maddeleri kontrol et; tik listesi için */
function getCompletionChecklist(inspection: Inspection): { label: string; ok: boolean }[] {
  const items: { label: string; ok: boolean }[] = []
  const media = inspection.media ?? []
  const checkItems = inspection.checkItems ?? []
  const identityData = inspection.identityData ?? {}
  const legalData = inspection.legalData ?? {}
  const resultData = inspection.resultData ?? {}

  // Step A – Kimlik ve Konum (konum otomatik, personel girmek zorunda değil)
  const av = inspection.addressVerified
  const addressVerifiedOk =
    av === true ||
    av === false ||
    av === 'E' ||
    av === 'H' ||
    (typeof av === 'string' && av.length > 0)
  items.push({
    label: 'Adres doğruluğu seçildi',
    ok: addressVerifiedOk,
  })
  const hasIdentityPhoto = media.some((m) => (m as { category?: string }).category === 'identity')
  items.push({
    label: 'Bina girişi fotoğrafı yüklendi',
    ok: hasIdentityPhoto,
  })

  // Step B – Tapu / Borç / Şerh: tapu türü + "Var" olan her madde için belge
  const tapuTypeRaw = legalData.tapuType
  const tapuType =
    typeof tapuTypeRaw === 'string' ? tapuTypeRaw.trim() : tapuTypeRaw != null ? String(tapuTypeRaw).trim() : ''
  items.push({ label: 'Tapu türü seçildi', ok: tapuType.length > 0 })
  const legalYesKeys = [
    'hasIpotek',
    'hasHaciz',
    'hasIntifa',
    'aileKonutuSerhiVar',
    'belediyeBorcuVar',
    'aidatBorcuVar',
  ] as const
  const anyLegalYes = legalYesKeys.some((k) => legalData[k] === 'E' || legalData[k] === true)
  const hasLegalMedia = media.some((m) => (m as { category?: string }).category === 'legal')
  items.push({
    label: 'Borç/Şerh "Var" ise belge yüklendi',
    ok: !anyLegalYes || hasLegalMedia,
  })

  // Step E – MINOR/MAJOR olan maddelerde not + foto
  const minorMajorItems = checkItems.filter((c) => c.status === 'MINOR' || c.status === 'MAJOR')
  let allMinorMajorOk = true
  for (const item of minorMajorItems) {
    const hasNote = !!item.note?.trim()
    const hasPhoto = media.some((m) => m.checkItemId === item.id)
    if (!hasNote || !hasPhoto) allMinorMajorOk = false
  }
  if (minorMajorItems.length > 0) {
    items.push({
      label: `Sorunlu maddeler (${minorMajorItems.length} adet) için not + foto yüklendi`,
      ok: allMinorMajorOk,
    })
  }

  // Step G – Sonuç
  items.push({
    label: 'Genel değerlendirme seçildi',
    ok: !!(resultData.generalAssessment as string)?.trim(),
  })
  const suitable = resultData.suitableForSale
  items.push({
    label: 'Satışa uygun mu? seçildi',
    ok: suitable === true || suitable === false,
  })

  return items
}

export default function FieldInspectionDetail({
  initialInspection,
}: {
  initialInspection: Inspection
}) {
  const router = useRouter()
  const [inspection, setInspection] = useState<Inspection>(initialInspection)
  const [assignUserId, setAssignUserId] = useState('')
  const [personnelList, setPersonnelList] = useState<UserOption[]>([])
  const [personnelLoading, setPersonnelLoading] = useState(false)
  const [approvePublish, setApprovePublish] = useState(false)
  const [rejectNote, setRejectNote] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setPersonnelLoading(true)
    fetch('/api/users')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setPersonnelList(data)
      })
      .finally(() => setPersonnelLoading(false))
  }, [])

  const canAssign = inspection.status === 'REQUESTED'
  const canStart = inspection.status === 'ASSIGNED'
  const canComplete = inspection.status === 'IN_PROGRESS' || inspection.status === 'NEEDS_INFO'
  const canApprove = inspection.status === 'COMPLETED'
  const canReject = inspection.status === 'COMPLETED'
  const showForm = inspection.status === 'IN_PROGRESS' || inspection.status === 'NEEDS_INFO'

  const api = (action: string, body: Record<string, unknown> = {}) => {
    setLoading(true)
    return fetch(`/api/field-inspections/${inspection.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          const err = new Error(data.error) as Error & { missing?: string[] }
          if (Array.isArray(data.missing)) err.missing = data.missing
          throw err
        }
        if (data.record) setInspection(data.record)
        router.refresh()
        return data
      })
      .finally(() => setLoading(false))
  }

  const onAssign = () => {
    if (!assignUserId.trim()) {
      toast.warning('Personel seçin veya kullanıcı ID girin')
      return
    }
    api('assign', { assignedTo: assignUserId.trim() })
      .then(() => toast.success('Personel atandı'))
      .catch((e) => toast.error(e.message))
  }

  const onStart = () => {
    api('start')
      .then(() => toast.success('Kontrol başlatıldı'))
      .catch((e) => toast.error(e.message))
  }

  const completionChecklist = getCompletionChecklist(inspection)
  const allComplete = completionChecklist.length > 0 && completionChecklist.every((c) => c.ok)

  const onComplete = () => {
    if (!allComplete) {
      toast.warning('Tamamlamak için tüm zorunlu maddeleri tamamlayın (aşağıdaki listede ✓ olmalı).')
      return
    }
    api('complete')
      .then(() => toast.success('Kontrol tamamlandı'))
      .catch((e: Error & { missing?: string[] }) => {
        const msg = e.message || 'Tamamlanamadı'
        const missing = e.missing
        if (Array.isArray(missing) && missing.length) {
          toast.error(`${msg}: ${missing.join(', ')}`)
        } else {
          toast.error(msg)
        }
      })
  }

  const onApprove = () => {
    api('approve', { publishReady: approvePublish })
      .then((data) => {
        toast.success('Onaylandı')
        if ((data as { publicSlug?: string }).publicSlug) {
          const slug = (data as { publicSlug: string }).publicSlug
          const url = `${typeof window !== 'undefined' ? window.location.origin : ''}/public/inspection/${slug}`
          toast.info(`Alıcı raporu: ${url}`)
        }
      })
      .catch((e) => toast.error(e.message))
  }

  const onReject = () => {
    api('reject', { note: rejectNote })
      .then(() => toast.success('Reddedildi'))
      .catch((e) => toast.error(e.message))
  }

  const onDraftSaved = (updated: Inspection) => setInspection(updated)

  return (
    <Row>
      <Col xl={12}>
        {(inspection.debtFlag || inspection.lienFlag) && (
          <div className="alert alert-danger d-flex align-items-center mb-3" role="alert">
            <IconifyIcon icon="solar:danger-triangle-bold" className="fs-24 me-2" />
            <div>
              <strong>Borç/Şerh tespit edildi</strong> – Belge ekli. İlan yayınlamadan önce ekstra onay gerekebilir.
            </div>
          </div>
        )}

        <Card className="mb-3">
          <CardBody>
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
              <div>
                <h5 className="mb-1">
                  <Link href={`/property/details/${inspection.propertyId}`} className="text-dark">
                    {inspection.property?.title ?? inspection.propertyId}
                  </Link>
                </h5>
                <p className="text-muted mb-0 small">
                  {[inspection.property?.district, inspection.property?.city]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
              <Badge bg={statusVariant[inspection.status] ?? 'secondary'} className="fs-13">
                {statusLabels[inspection.status] ?? inspection.status}
              </Badge>
            </div>
            <Row className="g-2">
              <Col md={6} lg={3}>
                <span className="text-muted small">Risk</span>
                <div>
                  <Badge bg="secondary">{inspection.riskLevel} ({inspection.riskScore})</Badge>
                </div>
              </Col>
              <Col md={6} lg={3}>
                <span className="text-muted small">Sorun sayısı</span>
                <div className="fw-medium">{inspection.totalIssuesCount}</div>
              </Col>
              <Col md={6} lg={3}>
                <span className="text-muted small">Atanan</span>
                <div className="fw-medium">
                  {inspection.assignedTo
                    ? (() => {
                        const u = personnelList.find((x) => x.id === inspection.assignedTo || x.email === inspection.assignedTo)
                        return u ? [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email : inspection.assignedTo
                      })()
                    : '—'}
                </div>
              </Col>
              <Col md={6} lg={3}>
                <span className="text-muted small">Tamamlanma</span>
                <div className="fw-medium">
                  {inspection.completedAt
                    ? new Date(inspection.completedAt).toLocaleString('tr-TR')
                    : '—'}
                </div>
              </Col>
            </Row>

            {inspection.alerts?.length > 0 && (
              <ListGroup className="mt-3">
                <ListGroup.Item className="bg-light fw-medium">Uyarılar</ListGroup.Item>
                {inspection.alerts.map((a) => (
                  <ListGroup.Item key={a.id} variant={a.severity === 'HIGH' ? 'danger' : undefined}>
                    <Badge bg="secondary" className="me-2">{a.type}</Badge>
                    {a.message}
                  </ListGroup.Item>
                ))}
              </ListGroup>
            )}

            <div className="d-flex flex-wrap gap-2 mt-3 inspection-detail-actions">
              {canAssign && (
                <div className="d-flex gap-1 align-items-center flex-wrap">
                  <Form.Select
                    value={assignUserId}
                    onChange={(e) => setAssignUserId(e.target.value)}
                    style={{ minWidth: 220 }}
                    size="sm"
                    disabled={personnelLoading}
                  >
                    <option value="">Personel seçin</option>
                    {personnelList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {[u.firstName, u.lastName].filter(Boolean).join(' ') || u.email} ({u.email})
                      </option>
                    ))}
                  </Form.Select>
                  <Button size="sm" variant="primary" onClick={onAssign} disabled={loading || !assignUserId.trim()}>
                    Personel Ata
                  </Button>
                </div>
              )}
              {canStart && (
                <Button size="sm" variant="primary" onClick={onStart} disabled={loading}>
                  Kontrolü Başlat
                </Button>
              )}
              {canComplete && (
                <>
                  <div className="w-100 mt-2 mb-2">
                    <small className="text-muted d-block mb-1">
                      <strong>Tamamlanma kontrol listesi</strong> – Tümü ✓ olmadan bitiremezsiniz:
                    </small>
                    <ul className="list-unstyled mb-0 small">
                      {completionChecklist.map((c, i) => (
                        <li key={i} className={c.ok ? 'text-success' : 'text-danger'}>
                          {c.ok ? (
                            <IconifyIcon icon="solar:check-circle-bold" className="me-1" />
                          ) : (
                            <IconifyIcon icon="solar:close-circle-bold" className="me-1" />
                          )}
                          {c.label}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Button
                    size="sm"
                    variant="success"
                    onClick={onComplete}
                    disabled={loading || !allComplete}
                    title={!allComplete ? 'Tüm zorunlu maddeleri tamamlayın' : ''}
                  >
                    Tamamla
                  </Button>
                </>
              )}
              {canApprove && (
                <>
                  <Form.Check
                    type="checkbox"
                    label="Yayına hazır işaretle"
                    checked={approvePublish}
                    onChange={(e) => setApprovePublish(e.target.checked)}
                  />
                  <Button size="sm" variant="success" onClick={onApprove} disabled={loading}>
                    Onayla
                  </Button>
                </>
              )}
              {canReject && (
                <>
                  <Form.Control
                    placeholder="Red nedeni (opsiyonel)"
                    value={rejectNote}
                    onChange={(e) => setRejectNote(e.target.value)}
                    style={{ width: 200 }}
                    size="sm"
                  />
                  <Button size="sm" variant="danger" onClick={onReject} disabled={loading}>
                    Reddet
                  </Button>
                </>
              )}
              {inspection.publicReport?.publicSlug && (
                <Link href={`/public/inspection/${inspection.publicReport.publicSlug}`} target="_blank">
                  <Button size="sm" variant="outline-primary">
                    Alıcı raporunu görüntüle
                  </Button>
                </Link>
              )}
              <Link href="/panel/saha/kontrol">
                <Button size="sm" variant="soft-secondary">
                  <IconifyIcon icon="solar:arrow-left-outline" className="me-1" />
                  Listeye dön
                </Button>
              </Link>
            </div>
          </CardBody>
        </Card>

        {showForm && (
          <InspectionFormStepper
            inspection={inspection}
            onSaveDraft={onDraftSaved}
          />
        )}

        {!showForm && (inspection.status === 'COMPLETED' || inspection.status === 'APPROVED') && (
          <Card>
            <CardBody>
              <h6 className="mb-2">Özet veriler</h6>
              {inspection.resultData && (
                <pre className="bg-light p-2 rounded small mb-0" style={{ maxHeight: 200, overflow: 'auto' }}>
                  {JSON.stringify(inspection.resultData, null, 2)}
                </pre>
              )}
            </CardBody>
          </Card>
        )}
      </Col>
    </Row>
  )
}
