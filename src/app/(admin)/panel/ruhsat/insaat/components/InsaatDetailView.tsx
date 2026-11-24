'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Badge, Button, Card, Col, Form, Modal, ProgressBar, Row } from 'react-bootstrap'
import {
  BUILDING_STAGES,
  FINAL_STAGE,
  PERMIT_DOCS,
  PERMIT_FILE_MAX_BYTES,
  STAGE_COMPLETION_FIELDS,
  buildingStage,
  buildingStatus,
  daysUntil,
  permitDeadlines,
  permitDocLabel,
  requiredDocCount,
  stageIndex,
  stageLabel,
  statusesForStage,
} from '@/lib/building-permit'
import InsaatFormModal, { insaatToForm, type InsaatForm } from './InsaatFormModal'

type Doc = {
  id: string
  docType: string
  originalFileName: string
  mimeType: string
  fileSize: number
  uploadedByName: string | null
  uploadedAt: string
}
type Event = {
  id: string
  eventType: string
  note: string | null
  fromStatus: string | null
  toStatus: string | null
  actorName: string | null
  createdAt: string
}
type Project = Record<string, unknown> & {
  id: string
  name: string
  stage: string
  status: string
  progress: number
  permitDate: string | null
  constructionStartDate: string | null
  occupancyPermitDate: string | null
  notRequiredDocs: string[]
  missingDocs: string[]
  documents: Doc[]
  events: Event[]
  constructionArea: number | null
}

const dateText = (v: unknown) => (typeof v === 'string' && v ? new Date(v).toLocaleDateString('tr-TR') : '—')
const dateTimeText = (v: string) => new Date(v).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
const sizeText = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const show = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))
const dateInput = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 10) : '')

const EVENT_LABEL: Record<string, string> = {
  CREATED: 'Kayıt oluşturuldu',
  UPDATED: 'Bilgiler güncellendi',
  STATUS: 'Durum değişti',
  STAGE: 'Aşama değişti',
  PROGRESS: 'İnşaat ilerlemesi',
  NOTE: 'Not',
  UPLOAD: 'Belge yüklendi',
  DOC_DELETE: 'Belge silindi',
  DOC_NOT_REQUIRED: 'Belge gerekli değil',
  DOC_REQUIRED: 'Belge tekrar gerekli',
}

async function api(url: string, init?: RequestInit) {
  const res = await fetch(url, init)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data?.error || `İşlem başarısız (HTTP ${res.status})`)
  return data
}
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

function DeadlineLine({ label, date }: { label: string; date: Date }) {
  const left = daysUntil(date)
  const cls = left < 0 ? 'text-danger fw-semibold' : left <= 90 ? 'text-danger' : left <= 180 ? 'text-warning' : 'text-muted'
  return (
    <div className="small">
      {label}: <strong>{date.toLocaleDateString('tr-TR')}</strong>{' '}
      <span className={cls}>({left < 0 ? `${-left} gün geçti — ruhsat süresi dolmuş olabilir` : `${left} gün kaldı`})</span>
    </div>
  )
}

export default function InsaatDetailView({ id }: { id: string }) {
  const router = useRouter()
  const [project, setProject] = useState<Project | null>(null)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [viewStage, setViewStage] = useState<string | null>(null)

  const [showEdit, setShowEdit] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [deleteDoc, setDeleteDoc] = useState<Doc | null>(null)
  const [showComplete, setShowComplete] = useState(false)
  const [completeForm, setCompleteForm] = useState<Record<string, string>>({})
  const [showBack, setShowBack] = useState(false)

  const [newStatus, setNewStatus] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [missingPick, setMissingPick] = useState<string[]>([])
  const [note, setNote] = useState('')
  const [progress, setProgress] = useState(0)
  const [startDate, setStartDate] = useState('')

  const fileInput = useRef<HTMLInputElement>(null)
  const uploadTarget = useRef<string>('')

  const load = useCallback(async () => {
    try {
      const data = (await api(`/api/ruhsat/insaat/${id}`, { cache: 'no-store' })) as Project
      setProject(data)
      setLoadError('')
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Yüklenemedi')
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (!project) return
    setNewStatus(project.status)
    setMissingPick(project.missingDocs)
    setProgress(project.progress)
    setStartDate(dateInput(project.constructionStartDate))
  }, [project])

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key)
    setActionError('')
    try {
      await fn()
      await load()
      return true
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'İşlem başarısız')
      return false
    } finally {
      setBusy(null)
    }
  }

  const docsByType = useMemo(() => {
    const m = new Map<string, Doc[]>()
    for (const d of project?.documents ?? []) m.set(d.docType, [...(m.get(d.docType) ?? []), d])
    return m
  }, [project])

  const editInitial = useMemo(() => (project ? insaatToForm(project) : null), [project])

  if (loadError && !project)
    return (
      <Card>
        <Card.Body>
          <p className="text-danger mb-2">{loadError}</p>
          <Link href="/panel/ruhsat/insaat">← İnşaat listesine dön</Link>
        </Card.Body>
      </Card>
    )
  if (!project)
    return (
      <Card>
        <Card.Body className="text-muted">Yükleniyor...</Card.Body>
      </Card>
    )

  const finished = project.stage === FINAL_STAGE.key
  const current = buildingStage(project.stage)
  const currentIdx = stageIndex(project.stage)
  const nextStage = BUILDING_STAGES[currentIdx + 1]
  // Which stage's documents are shown: the current one unless another step was clicked.
  const shownKey = viewStage ?? (finished ? BUILDING_STAGES[BUILDING_STAGES.length - 1].key : project.stage)
  const shown = buildingStage(shownKey)
  const shownIdx = stageIndex(shownKey)
  const st = buildingStatus(project.status, project.stage)
  const reqCount = current ? requiredDocCount(current.key, project.notRequiredDocs) : 0
  const doneCount = reqCount - project.missingDocs.length
  const percent = reqCount ? Math.round((doneCount / reqCount) * 100) : 100
  const canComplete = !finished && project.missingDocs.length === 0
  const deadlines = permitDeadlines(project)
  const completionFields = STAGE_COMPLETION_FIELDS[project.stage] ?? []

  const pickUpload = (docType: string) => {
    uploadTarget.current = docType
    fileInput.current?.click()
  }
  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    const docType = uploadTarget.current
    if (!files.length || !docType) return
    const tooBig = files.find((f) => f.size > PERMIT_FILE_MAX_BYTES)
    if (tooBig) {
      setActionError(`${tooBig.name}: dosya en fazla 25 MB olabilir`)
      return
    }
    const fd = new FormData()
    fd.set('docType', docType)
    files.forEach((f) => fd.append('file', f))
    await run(`upload-${docType}`, () => api(`/api/ruhsat/insaat/${id}/documents`, { method: 'POST', body: fd }))
  }

  const toggleRequired = (docType: string, notRequired: boolean) =>
    run(`flag-${docType}`, () => api(`/api/ruhsat/insaat/${id}/documents`, json('PATCH', { docType, notRequired })))

  const saveStatus = async () => {
    const ok = await run('status', () =>
      api(`/api/ruhsat/insaat/${id}/status`, json('POST', { status: newStatus, note: statusNote, missingDocs: newStatus === 'EKSIK' ? missingPick : [] })),
    )
    if (ok) setStatusNote('')
  }

  const saveProgress = () =>
    run('progress', () => api(`/api/ruhsat/insaat/${id}/stage`, json('POST', { action: 'progress', progress, constructionStartDate: startDate })))

  const openComplete = () => {
    const f: Record<string, string> = {}
    for (const field of completionFields) f[field.key] = field.type === 'date' ? dateInput(project[field.key]) : show(project[field.key]) === '—' ? '' : String(project[field.key])
    setCompleteForm(f)
    setActionError('')
    setShowComplete(true)
  }
  const completeStage = async () => {
    const ok = await run('complete', () => api(`/api/ruhsat/insaat/${id}/stage`, json('POST', { action: 'complete', ...completeForm })))
    if (ok) {
      setShowComplete(false)
      setViewStage(null)
    }
  }
  const stageBack = async () => {
    const ok = await run('back', () => api(`/api/ruhsat/insaat/${id}/stage`, json('POST', { action: 'back' })))
    if (ok) {
      setShowBack(false)
      setViewStage(null)
    }
  }

  const addNote = async () => {
    if (!note.trim()) return
    const ok = await run('note', () => api(`/api/ruhsat/insaat/${id}/notes`, json('POST', { note })))
    if (ok) setNote('')
  }

  const saveEdit = async (form: InsaatForm) => {
    await api(`/api/ruhsat/insaat/${id}`, json('PATCH', form))
    setShowEdit(false)
    await load()
  }

  const removeProject = async () => {
    const ok = await run('delete', () => api(`/api/ruhsat/insaat/${id}`, { method: 'DELETE' }))
    if (ok) router.push('/panel/ruhsat/insaat')
  }

  const info: [string, unknown][] = [
    ['Konum', [project.city, project.district, project.neighborhood].filter(Boolean).join(' / ')],
    ['Ada / Parsel', project.block || project.parcel ? `${show(project.block)} / ${show(project.parcel)}` : ''],
    ['Belediye', project.municipality],
    ['Yapı Sahibi', project.ownerName],
    ['Müteahhit', project.contractorName],
    ['Yapı Denetim', project.inspectionFirm],
    ['Yapı Sınıfı', project.buildingClass],
    ['Kat / B.B.', project.floorCount != null || project.unitCount != null ? `${show(project.floorCount)} kat / ${show(project.unitCount)} B.B.` : ''],
    ['İnşaat Alanı', project.constructionArea != null ? `${project.constructionArea.toLocaleString('tr-TR')} m²` : ''],
    ['Ruhsat', project.permitNo ? `${project.permitNo} · ${dateText(project.permitDate)}` : ''],
    ['Kat İrtifakı', project.easementDate ? dateText(project.easementDate) : ''],
    ['İnşaat', project.constructionStartDate ? `${dateText(project.constructionStartDate)} → ${project.constructionEndDate ? dateText(project.constructionEndDate) : `%${project.progress}`}` : ''],
    ['İskân', project.occupancyPermitNo ? `${project.occupancyPermitNo} · ${dateText(project.occupancyPermitDate)}` : ''],
    ['Kat Mülkiyeti', project.condominiumDate ? dateText(project.condominiumDate) : ''],
  ]
  const statusOptions = statusesForStage(project.stage)
  const stageDocKeys = PERMIT_DOCS.filter((d) => d.stage === project.stage && !d.optional).map((d) => d.key)

  return (
    <>
      <input ref={fileInput} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="d-none" onChange={onFiles} />

      <div className="mb-2">
        <Link href="/panel/ruhsat/insaat" className="small">
          ← İnşaat listesi
        </Link>
      </div>

      {actionError && !showComplete && (
        <div className="alert alert-danger d-flex justify-content-between align-items-center py-2">
          <span>{actionError}</span>
          <Button size="sm" variant="link" className="p-0" onClick={() => setActionError('')}>
            Kapat
          </Button>
        </div>
      )}

      {/* Genel bilgiler + aşama çubuğu */}
      <Card className="mb-3">
        <Card.Header className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h4 className="card-title mb-0">{project.name}</h4>
            <Badge bg="primary-subtle" text="primary">
              {finished ? 'Tamamlandı' : `${currentIdx + 1}. aşama · ${current?.short}`}
            </Badge>
            {!finished && <Badge bg={st.bg}>{st.label}</Badge>}
          </div>
          <div className="d-flex gap-2">
            <Button size="sm" variant="outline-primary" onClick={() => setShowEdit(true)}>
              Bilgileri Düzenle
            </Button>
            <Button size="sm" variant="outline-danger" onClick={() => setShowDelete(true)}>
              Sil
            </Button>
          </div>
        </Card.Header>
        <Card.Body className="border-bottom">
          <div className="d-flex align-items-start">
            {BUILDING_STAGES.map((s, i) => {
              const state = finished || i < currentIdx ? 'done' : i === currentIdx ? 'current' : 'next'
              const selected = shownKey === s.key
              return (
                <div key={s.key} className="flex-fill text-center position-relative" style={{ minWidth: 0 }}>
                  {i > 0 && (
                    <div
                      className={`position-absolute ${state === 'next' ? 'bg-secondary bg-opacity-25' : 'bg-success'}`}
                      style={{ height: 3, top: 15, right: '50%', width: '100%', zIndex: 0 }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setViewStage(s.key)}
                    aria-label={`${s.label} belgelerini göster`}
                    className={`btn btn-sm rounded-circle position-relative fw-bold p-0 ${
                      state === 'done' ? 'btn-success' : state === 'current' ? 'btn-primary' : 'btn-secondary'
                    }`}
                    style={{ width: 32, height: 32, zIndex: 1, boxShadow: selected ? '0 0 0 4px rgba(13,110,253,.35)' : undefined }}>
                    {state === 'done' ? '✓' : i + 1}
                  </button>
                  <div className={`small mt-1 text-truncate px-1 ${state === 'current' ? 'fw-semibold' : 'text-muted'}`}>{s.short}</div>
                </div>
              )
            })}
          </div>
          {deadlines && (deadlines.startBy || deadlines.finishBy) && !finished && (
            <div className="mt-3 pt-2 border-top">
              <div className="small text-muted mb-1">Yasal süreler (ruhsattan itibaren 2 yılda başlama, 5 yılda bitirme ve iskân):</div>
              {deadlines.startBy && <DeadlineLine label="İnşaata başlama son tarihi" date={deadlines.startBy} />}
              {deadlines.finishBy && <DeadlineLine label="İnşaatı bitirme / iskân son tarihi" date={deadlines.finishBy} />}
            </div>
          )}
        </Card.Body>
        <Card.Body>
          <Row className="g-3">
            {info.map(([label, value]) => (
              <Col key={label} sm={6} lg={3}>
                <div className="small text-muted">{label}</div>
                <div className="fw-medium">{show(value)}</div>
              </Col>
            ))}
          </Row>
          {typeof project.note === 'string' && project.note && (
            <p className="small text-muted mt-3 mb-0" style={{ whiteSpace: 'pre-wrap' }}>
              {project.note}
            </p>
          )}
        </Card.Body>
      </Card>

      <Row className="g-3">
        {/* Belgeler: seçili aşama */}
        <Col lg={7}>
          {shown && (
            <Card>
              <Card.Header>
                <div className="d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <h5 className="card-title mb-0">
                      {shownIdx + 1}. {shown.label} — Belgeler
                    </h5>
                    <div className="small text-muted">
                      {finished || shownIdx < currentIdx
                        ? 'Tamamlanan aşama'
                        : shownIdx === currentIdx
                          ? 'Şu anki aşama'
                          : 'Sıradaki aşama — belgeleri önceden yükleyebilirsiniz'}
                    </div>
                  </div>
                  {viewStage && viewStage !== project.stage && !finished && (
                    <Button size="sm" variant="link" onClick={() => setViewStage(null)}>
                      Şu anki aşamaya dön
                    </Button>
                  )}
                </div>
              </Card.Header>
              <Card.Body className="p-0">
                {shown.groups.map((group) => (
                  <div key={group.title}>
                    <div className="px-3 py-2 bg-light-subtle small fw-semibold text-uppercase text-muted border-top">{group.title}</div>
                    {group.docs.map((doc) => {
                      const files = docsByType.get(doc.key) ?? []
                      const notRequired = project.notRequiredDocs.includes(doc.key)
                      const state = files.length ? 'done' : notRequired ? 'skip' : doc.optional ? 'optional' : 'missing'
                      return (
                        <div key={doc.key} className={`px-3 py-2 border-top ${notRequired ? 'opacity-50' : ''}`}>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span
                              className={`badge rounded-pill ${state === 'done' ? 'bg-success' : state === 'missing' ? 'bg-danger' : 'bg-secondary'}`}
                              style={{ width: 78 }}>
                              {state === 'done' ? 'Yüklendi' : state === 'missing' ? 'Eksik' : state === 'skip' ? 'Gerekmez' : 'İsteğe bağlı'}
                            </span>
                            <span className="flex-grow-1">
                              {doc.label}
                              {doc.result && <span className="small text-muted ms-1">· kurumdan gelir, aşama sonunda yüklenir</span>}
                            </span>
                            {!doc.optional && !files.length && (
                              <Form.Check
                                type="switch"
                                id={`nr-${doc.key}`}
                                label={<span className="small">Gerekli değil</span>}
                                checked={notRequired}
                                disabled={busy === `flag-${doc.key}`}
                                onChange={(e) => toggleRequired(doc.key, e.target.checked)}
                              />
                            )}
                            <Button size="sm" variant="outline-primary" disabled={busy === `upload-${doc.key}`} onClick={() => pickUpload(doc.key)}>
                              {busy === `upload-${doc.key}` ? 'Yükleniyor...' : '+ Yükle'}
                            </Button>
                          </div>
                          {files.length > 0 && (
                            <ul className="list-unstyled small mb-0 mt-2 ms-1">
                              {files.map((f) => (
                                <li key={f.id} className="d-flex align-items-center gap-2 py-1">
                                  <a href={`/api/ruhsat/insaat/documents/${f.id}`} target="_blank" rel="noopener noreferrer" className="text-truncate">
                                    {f.originalFileName}
                                  </a>
                                  <span className="text-muted text-nowrap">
                                    {sizeText(f.fileSize)} · {dateText(f.uploadedAt)}
                                    {f.uploadedByName ? ` · ${f.uploadedByName}` : ''}
                                  </span>
                                  <a href={`/api/ruhsat/insaat/documents/${f.id}?download=1`} className="ms-auto text-nowrap">
                                    İndir
                                  </a>
                                  <Button size="sm" variant="link" className="text-danger p-0 text-nowrap" onClick={() => setDeleteDoc(f)}>
                                    Sil
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </Card.Body>
              <Card.Footer className="small text-muted">PDF, JPG, PNG veya WEBP · dosya başına en fazla 25 MB · birden fazla dosya seçilebilir</Card.Footer>
            </Card>
          )}
        </Col>

        <Col lg={5}>
          {/* Aşama ilerlemesi ve tamamlama */}
          <Card className="mb-3 border-primary">
            <Card.Header>
              <h5 className="card-title mb-0">{finished ? 'Süreç Tamamlandı' : `Şu anki aşama: ${current?.label}`}</h5>
            </Card.Header>
            <Card.Body>
              {finished ? (
                <p className="mb-0 small">Ruhsat, kat irtifakı, inşaat, iskân ve kat mülkiyeti aşamalarının hepsi tamamlandı. Belgeler arşivde duruyor.</p>
              ) : (
                <>
                  <p className="small text-muted">{current?.description}</p>

                  {project.stage === 'INSAAT' && (
                    <div className="border rounded p-2 mb-3">
                      <div className="d-flex justify-content-between small mb-1">
                        <span>İnşaat ilerlemesi</span>
                        <strong>%{progress}</strong>
                      </div>
                      <ProgressBar now={progress} variant={progress === 100 ? 'success' : 'warning'} style={{ height: 8 }} className="mb-1" />
                      <Form.Range
                        min={0}
                        max={100}
                        step={5}
                        value={progress}
                        aria-label="İnşaat ilerlemesi yüzdesi"
                        onChange={(e) => setProgress(Number(e.target.value))}
                      />
                      <Row className="g-2 align-items-end">
                        <Col>
                          <Form.Label className="small mb-0" htmlFor="insaat-start-date">
                            İnşaata başlama tarihi
                          </Form.Label>
                          <Form.Control id="insaat-start-date" size="sm" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                        </Col>
                        <Col xs="auto">
                          <Button
                            size="sm"
                            disabled={busy === 'progress' || (progress === project.progress && startDate === dateInput(project.constructionStartDate))}
                            onClick={saveProgress}>
                            Kaydet
                          </Button>
                        </Col>
                      </Row>
                    </div>
                  )}

                  <div className="d-flex justify-content-between small mb-1">
                    <span>Gerekli belgeler</span>
                    <span>
                      {doneCount} / {reqCount}
                    </span>
                  </div>
                  <ProgressBar now={percent} variant={percent === 100 ? 'success' : 'primary'} style={{ height: 6 }} className="mb-3" />

                  {canComplete ? (
                    <div className="alert alert-success py-2 small mb-2">Bu aşamanın tüm gerekli belgeleri tamam. Aşamayı tamamlayıp bir sonrakine geçebilirsiniz.</div>
                  ) : (
                    <div className="small text-muted mb-2">
                      Eksik: {project.missingDocs.slice(0, 4).map(permitDocLabel).join(', ')}
                      {project.missingDocs.length > 4 ? ` ve ${project.missingDocs.length - 4} belge daha` : ''}
                    </div>
                  )}
                  <Button className="w-100" variant={canComplete ? 'success' : 'outline-secondary'} disabled={!canComplete} onClick={openComplete}>
                    Aşamayı Tamamla → {nextStage ? nextStage.short : FINAL_STAGE.label}
                  </Button>
                </>
              )}
              {currentIdx > 0 && (
                <div className="text-end mt-2">
                  <Button size="sm" variant="link" className="text-muted p-0" onClick={() => setShowBack(true)}>
                    Önceki aşamaya geri al
                  </Button>
                </div>
              )}
            </Card.Body>
          </Card>

          {/* Durum */}
          {!finished && (
            <Card className="mb-3">
              <Card.Header>
                <h5 className="card-title mb-0">Durum</h5>
              </Card.Header>
              <Card.Body>
                <div className="mb-2 small">
                  Şu anki durum: <Badge bg={st.bg}>{st.label}</Badge>
                </div>
                <Form.Select aria-label="Yeni durum" value={newStatus} onChange={(e) => setNewStatus(e.target.value)} className="mb-2">
                  {statusOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {buildingStatus(s.value, project.stage).label}
                    </option>
                  ))}
                </Form.Select>

                {newStatus === 'EKSIK' && (
                  <div className="border rounded p-2 mb-2" style={{ maxHeight: 220, overflowY: 'auto' }}>
                    <div className="small text-muted mb-1">İstenen eksik belgeler:</div>
                    {stageDocKeys.map((k) => (
                      <Form.Check
                        key={k}
                        id={`miss-${k}`}
                        className="small"
                        label={permitDocLabel(k)}
                        checked={missingPick.includes(k)}
                        onChange={(e) => setMissingPick((p) => (e.target.checked ? [...p, k] : p.filter((x) => x !== k)))}
                      />
                    ))}
                  </div>
                )}

                <Form.Control
                  as="textarea"
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  aria-label="Durum açıklaması"
                  placeholder="Açıklama (ör. dosya imar müdürlüğüne teslim edildi, evrak no...)"
                  className="mb-2"
                />
                <Button className="w-100" disabled={busy === 'status' || (newStatus === project.status && !statusNote.trim())} onClick={saveStatus}>
                  {busy === 'status' ? 'Kaydediliyor...' : 'Durumu Güncelle'}
                </Button>
              </Card.Body>
            </Card>
          )}

          {/* Notlar ve geçmiş */}
          <Card>
            <Card.Header>
              <h5 className="card-title mb-0">Notlar ve Geçmiş</h5>
            </Card.Header>
            <Card.Body className="border-bottom">
              <Form.Control as="textarea" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Not yaz..." aria-label="Not" className="mb-2" />
              <Button size="sm" variant="primary" disabled={!note.trim() || busy === 'note'} onClick={addNote}>
                {busy === 'note' ? 'Ekleniyor...' : 'Not Ekle'}
              </Button>
            </Card.Body>
            <Card.Body className="p-0" style={{ maxHeight: 520, overflowY: 'auto' }}>
              {project.events.length === 0 && <p className="text-muted small p-3 mb-0">Henüz kayıt yok.</p>}
              {project.events.map((ev) => (
                <div key={ev.id} className={`px-3 py-2 border-top ${ev.eventType === 'STAGE' ? 'bg-success-subtle' : ''}`}>
                  <div className="d-flex justify-content-between gap-2 small">
                    <span className={`fw-semibold ${ev.eventType === 'NOTE' ? 'text-primary' : ''}`}>
                      {EVENT_LABEL[ev.eventType] ?? ev.eventType}
                      {ev.eventType === 'STATUS' && ev.toStatus && (
                        <>
                          {': '}
                          {ev.fromStatus ? `${buildingStatus(ev.fromStatus).label} → ` : ''}
                          <Badge bg={buildingStatus(ev.toStatus).bg}>{buildingStatus(ev.toStatus).label}</Badge>
                        </>
                      )}
                    </span>
                    <span className="text-muted text-nowrap">{dateTimeText(ev.createdAt)}</span>
                  </div>
                  {ev.note && (
                    <div className="small mt-1" style={{ whiteSpace: 'pre-wrap' }}>
                      {ev.note}
                    </div>
                  )}
                  {ev.actorName && <div className="small text-muted">{ev.actorName}</div>}
                </div>
              ))}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {editInitial && (
        <InsaatFormModal show={showEdit} title="Bilgileri Düzenle" initial={editInitial} showStageDates onHide={() => setShowEdit(false)} onSubmit={saveEdit} />
      )}

      {/* Aşamayı tamamla */}
      <Modal show={showComplete} onHide={() => busy !== 'complete' && setShowComplete(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{current?.label} aşamasını tamamla</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {actionError && <div className="alert alert-danger py-2">{actionError}</div>}
          <p className="small">
            Tamamlanınca inşaat {nextStage ? <><strong>{nextStage.label}</strong> aşamasına geçer.</> : <>süreci <strong>tamamlandı</strong> olarak kapanır.</>}
          </p>
          {completionFields.map((f) => (
            <Form.Group key={f.key} className="mb-2" controlId={`complete-${f.key}`}>
              <Form.Label className="small">{f.label} *</Form.Label>
              <Form.Control type={f.type} value={completeForm[f.key] ?? ''} onChange={(e) => setCompleteForm((c) => ({ ...c, [f.key]: e.target.value }))} />
            </Form.Group>
          ))}
          {project.stage === 'RUHSAT' && (
            <p className="small text-muted mb-0">Ruhsat tarihinden itibaren 2 yıllık başlama ve 5 yıllık bitirme süreleri otomatik takip edilecek.</p>
          )}
          {project.stage === 'INSAAT' && <p className="small text-muted mb-0">İlerleme %100 olarak kaydedilecek.</p>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShowComplete(false)} disabled={busy === 'complete'}>
            Vazgeç
          </Button>
          <Button variant="success" disabled={busy === 'complete' || completionFields.some((f) => !completeForm[f.key]?.trim())} onClick={completeStage}>
            {busy === 'complete' ? 'Kaydediliyor...' : 'Tamamla ve İlerle'}
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showBack} onHide={() => setShowBack(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Önceki aşamaya geri al</Modal.Title>
        </Modal.Header>
        <Modal.Body className="small">
          İnşaat <strong>{stageLabel(project.stage)}</strong> aşamasından <strong>{BUILDING_STAGES[Math.max(0, currentIdx - 1)]?.label}</strong> aşamasına geri
          alınacak. Yüklenen belgeler ve girilen tarihler silinmez; geçmişe kayıt düşer.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShowBack(false)}>
            Vazgeç
          </Button>
          <Button variant="warning" disabled={busy === 'back'} onClick={stageBack}>
            Geri Al
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={!!deleteDoc} onHide={() => setDeleteDoc(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Belgeyi sil</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <strong>{deleteDoc?.originalFileName}</strong> ({deleteDoc ? permitDocLabel(deleteDoc.docType) : ''}) kalıcı olarak silinecek. Bu işlem geri alınamaz.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setDeleteDoc(null)}>
            Vazgeç
          </Button>
          <Button
            variant="danger"
            disabled={busy === 'doc-delete'}
            onClick={async () => {
              const doc = deleteDoc
              if (!doc) return
              const ok = await run('doc-delete', () => api(`/api/ruhsat/insaat/documents/${doc.id}`, { method: 'DELETE' }))
              if (ok) setDeleteDoc(null)
            }}>
            Sil
          </Button>
        </Modal.Footer>
      </Modal>

      <Modal show={showDelete} onHide={() => setShowDelete(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>İnşaatı sil</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <strong>{project.name}</strong> kaydı, yüklenen tüm belgeleri ({project.documents.length} dosya) ve notlarıyla birlikte kalıcı olarak silinecek. Bu
          işlem geri alınamaz.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="light" onClick={() => setShowDelete(false)}>
            Vazgeç
          </Button>
          <Button variant="danger" disabled={busy === 'delete'} onClick={removeProject}>
            Kalıcı Olarak Sil
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
