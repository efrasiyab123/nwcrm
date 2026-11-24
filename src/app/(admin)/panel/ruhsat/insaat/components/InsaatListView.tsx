'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Badge, Button, Card, Col, Form, Row, Table } from 'react-bootstrap'
import { BUILDING_STAGES, BUILDING_STAGE_KEYS, BUILDING_STATUSES, FINAL_STAGE, buildingStatus, daysUntil, permitDeadlines, stageIndex } from '@/lib/building-permit'
import InsaatFormModal, { EMPTY_INSAAT_FORM, type InsaatForm } from './InsaatFormModal'

type BuildingProject = {
  id: string
  name: string
  city: string | null
  district: string | null
  neighborhood: string | null
  block: string | null
  parcel: string | null
  ownerName: string | null
  contractorName: string | null
  floorCount: number | null
  unitCount: number | null
  constructionArea: number | null
  permitNo: string | null
  permitDate: string | null
  status: string
  stage: string
  progress: number
  constructionStartDate: string | null
  occupancyPermitDate: string | null
  missingDocCount: number
  requiredDocCount: number
  documentCount: number
  updatedAt: string
}

const dateText = (v?: string | null) => (v ? new Date(v).toLocaleDateString('tr-TR') : '—')
const join = (...parts: (string | null)[]) => parts.filter(Boolean).join(' / ') || '—'

export default function InsaatListView() {
  const router = useRouter()
  const [list, setList] = useState<BuildingProject[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [stage, setStage] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  const load = useCallback(async (query: string, st: string, sg: string) => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (query) params.set('q', query)
      if (st) params.set('status', st)
      if (sg) params.set('stage', sg)
      const res = await fetch(`/api/ruhsat/insaat?${params.toString()}`, { cache: 'no-store' })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.error || 'Liste alınamadı')
      setList(data.list || [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Liste alınamadı')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => load(q.trim(), status, stage), 300)
    return () => clearTimeout(t)
  }, [q, status, stage, load])

  const create = async (form: InsaatForm) => {
    const res = await fetch('/api/ruhsat/insaat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error(data?.error || 'Kaydedilemedi')
    setShowCreate(false)
    // Straight into the new file so documents can be added right away.
    router.push(`/panel/ruhsat/insaat/${data.id}`)
  }

  const open = (id: string) => router.push(`/panel/ruhsat/insaat/${id}`)

  return (
    <>
      <Card>
        <Card.Header className="d-flex align-items-center justify-content-between flex-wrap gap-2">
          <div>
            <h4 className="card-title mb-0">İnşaatlar</h4>
            <p className="small text-muted mb-0">Yapı ruhsatı ve iskân sürecindeki inşaatlar</p>
          </div>
          <Button variant="primary" onClick={() => setShowCreate(true)}>
            + İnşaat Ekle
          </Button>
        </Card.Header>
        <Card.Body className="border-bottom">
          <Row className="g-2">
            <Col md={6} lg={5}>
              <Form.Control
                size="sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="İnşaat adı, ada/parsel, yapı sahibi, müteahhit, ruhsat no..."
              />
            </Col>
            <Col md={3}>
              <Form.Select size="sm" value={stage} onChange={(e) => setStage(e.target.value)}>
                <option value="">Tüm aşamalar</option>
                {[...BUILDING_STAGES, FINAL_STAGE].map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Select size="sm" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Tüm durumlar</option>
                {BUILDING_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
          </Row>
        </Card.Body>
        <Card.Body className="p-0">
          <div className="table-responsive">
            <Table hover className="mb-0 align-middle">
              <thead className="bg-light-subtle">
                <tr>
                  <th>İnşaat Adı</th>
                  <th>Konum</th>
                  <th>Ada / Parsel</th>
                  <th>Yapı Sahibi</th>
                  <th>Müteahhit</th>
                  <th className="text-center">Kat</th>
                  <th className="text-center">B.B.</th>
                  <th className="text-end">İnşaat Alanı</th>
                  <th>Ruhsat No</th>
                  <th>Aşama</th>
                  <th className="text-center">Belgeler</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={12} className="text-muted p-3">
                      Yükleniyor...
                    </td>
                  </tr>
                )}
                {!loading && error && (
                  <tr>
                    <td colSpan={12} className="text-danger p-3">
                      {error}
                    </td>
                  </tr>
                )}
                {!loading && !error && list.length === 0 && (
                  <tr>
                    <td colSpan={12} className="text-muted p-3">
                      Henüz inşaat eklenmemiş. Sağ üstteki “İnşaat Ekle” ile başlayın.
                    </td>
                  </tr>
                )}
                {!loading &&
                  !error &&
                  list.map((r) => {
                    const st = buildingStatus(r.status, r.stage)
                    const idx = stageIndex(r.stage)
                    const done = r.stage === FINAL_STAGE.key
                    const deadlines = permitDeadlines(r)
                    const nextDeadline = [deadlines?.startBy, deadlines?.finishBy].filter((d): d is Date => !!d).sort((a, b) => +a - +b)[0]
                    const left = nextDeadline ? daysUntil(nextDeadline) : null
                    return (
                      <tr key={r.id} role="button" onClick={() => open(r.id)}>
                        <td className="fw-semibold">{r.name}</td>
                        <td>{join(r.city, r.district, r.neighborhood)}</td>
                        <td>{r.block || r.parcel ? `${r.block || '—'} / ${r.parcel || '—'}` : '—'}</td>
                        <td>{r.ownerName || '—'}</td>
                        <td>{r.contractorName || '—'}</td>
                        <td className="text-center">{r.floorCount ?? '—'}</td>
                        <td className="text-center">{r.unitCount ?? '—'}</td>
                        <td className="text-end">{r.constructionArea != null ? `${r.constructionArea.toLocaleString('tr-TR')} m²` : '—'}</td>
                        <td>
                          {r.permitNo || '—'}
                          {r.permitDate && <div className="small text-muted">{dateText(r.permitDate)}</div>}
                        </td>
                        <td style={{ minWidth: 150 }}>
                          <div className="small fw-semibold">
                            {done ? 'Tamamlandı' : `${idx + 1}/${BUILDING_STAGE_KEYS.length - 1} · ${BUILDING_STAGES[idx]?.short}`}
                            {r.stage === 'INSAAT' && ` · %${r.progress}`}
                          </div>
                          <div className="d-flex gap-1 mt-1">
                            {BUILDING_STAGES.map((s, i) => (
                              <span
                                key={s.key}
                                title={s.label}
                                className={`rounded-pill flex-fill ${i < idx || done ? 'bg-success' : i === idx ? 'bg-primary' : 'bg-secondary bg-opacity-25'}`}
                                style={{ height: 4 }}
                              />
                            ))}
                          </div>
                          {left !== null && left <= 180 && (
                            <div className={`small mt-1 ${left < 0 ? 'text-danger fw-semibold' : left <= 90 ? 'text-danger' : 'text-warning'}`}>
                              {left < 0 ? `Yasal süre ${-left} gün geçti` : `Yasal süreye ${left} gün`}
                            </div>
                          )}
                        </td>
                        <td className="text-center">
                          {done || r.stage === 'INSAAT' ? (
                            <span className="text-muted">—</span>
                          ) : r.missingDocCount > 0 ? (
                            <Badge bg="danger-subtle" text="danger" title="Eksik belge sayısı">
                              {r.missingDocCount} eksik
                            </Badge>
                          ) : (
                            <Badge bg="success-subtle" text="success">
                              Tamam
                            </Badge>
                          )}
                        </td>
                        <td>
                          <Badge bg={done ? 'success' : st.bg}>{done ? 'Tamamlandı' : st.label}</Badge>
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </Table>
          </div>
        </Card.Body>
        {!loading && !error && list.length > 0 && <Card.Footer className="small text-muted">Toplam {list.length} inşaat</Card.Footer>}
      </Card>

      <InsaatFormModal show={showCreate} title="İnşaat Ekle" initial={EMPTY_INSAAT_FORM} onHide={() => setShowCreate(false)} onSubmit={create} />
    </>
  )
}
