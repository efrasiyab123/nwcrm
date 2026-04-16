'use client'

import { useMemo, useState } from 'react'
import { Badge, Button, Card, CardBody, CardHeader, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import { toast } from 'react-toastify'

export type CvSubmissionRow = {
  id: string
  fullName: string
  phone: string
  email: string | null
  city: string | null
  position: string | null
  experienceYears: number | null
  linkedinUrl: string | null
  portfolioUrl: string | null
  coverLetter: string | null
  status: string
  source: string
  careerHistory: string | null
  realEstateExperience: string | null
  networkStrength: string | null
  aboutSelf: string | null
  easierFinding: string | null
  cvOriginalFileName: string | null
  reviewedAt: Date | string | null
  reviewNote: string | null
  createdAt: Date | string
}

type AnalyticsCard = {
  label: string
  value: number
  variant: string
}

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'Başvuru Alındı' },
  { value: 'IN_REVIEW', label: 'İnceleniyor' },
  { value: 'REVIEWED', label: 'İncelendi' },
  { value: 'APPROVED', label: 'Olumlu' },
  { value: 'REJECTED', label: 'Olumsuz' },
]

function statusLabel(status: string) {
  const found = STATUS_OPTIONS.find((option) => option.value === status)
  return found?.label || status
}

function statusVariant(status: string) {
  const normalized = String(status || '').toUpperCase()
  if (normalized === 'NEW') return 'secondary'
  if (normalized === 'IN_REVIEW') return 'warning'
  if (normalized === 'REVIEWED') return 'info'
  if (normalized === 'APPROVED') return 'success'
  if (normalized === 'REJECTED') return 'danger'
  return 'dark'
}

function isToday(value: Date | string) {
  const date = new Date(value)
  const now = new Date()
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  )
}

export default function IsBasvurulariView({
  initialRows,
  tableMissing,
}: {
  initialRows: CvSubmissionRow[]
  tableMissing: boolean
}) {
  const [rows, setRows] = useState<CvSubmissionRow[]>(initialRows)
  const [selected, setSelected] = useState<CvSubmissionRow | null>(null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const analytics = useMemo<AnalyticsCard[]>(() => {
    const total = rows.length
    const newCount = rows.filter((row) => row.status === 'NEW').length
    const reviewedCount = rows.filter((row) => ['IN_REVIEW', 'REVIEWED'].includes(row.status)).length
    const todayCount = rows.filter((row) => isToday(row.createdAt)).length
    return [
      { label: 'Toplam Başvuru', value: total, variant: 'primary' },
      { label: 'Yeni Başvuru', value: newCount, variant: 'secondary' },
      { label: 'İncelenen', value: reviewedCount, variant: 'info' },
      { label: 'Bugün Alınan', value: todayCount, variant: 'success' },
    ]
  }, [rows])

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('tr')
    return rows.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false
      if (!normalized) return true
      return [
        row.fullName,
        row.phone,
        row.email || '',
        row.city || '',
        row.position || '',
        row.source || '',
      ]
        .join(' ')
        .toLocaleLowerCase('tr')
        .includes(normalized)
    })
  }, [query, rows, statusFilter])

  const persistUpdate = async (id: string, payload: { status: string; reviewNote: string | null }) => {
    setSaving(true)
    try {
      const res = await fetch(`/api/personel/is-basvurulari/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error || 'Başvuru güncellenemedi')

      setRows((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                status: payload.status,
                reviewNote: payload.reviewNote,
                reviewedAt: new Date().toISOString(),
              }
            : row
        )
      )
      setSelected((prev) =>
        prev && prev.id === id
          ? { ...prev, status: payload.status, reviewNote: payload.reviewNote, reviewedAt: new Date().toISOString() }
          : prev
      )
      toast.success('Başvuru güncellendi')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Güncelleme başarısız')
    } finally {
      setSaving(false)
    }
  }

  const deleteRow = async (id: string) => {
    if (!window.confirm('Bu başvuruyu kalıcı olarak silmek istediğinize emin misiniz?')) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/personel/is-basvurulari/${id}`, { method: 'DELETE' })
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(data.error || 'Başvuru silinemedi')
      setRows((prev) => prev.filter((row) => row.id !== id))
      if (selected?.id === id) setSelected(null)
      toast.success('Başvuru silindi')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Silme başarısız')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <Row className="g-3 mb-3">
        {analytics.map((item) => (
          <Col key={item.label} sm={6} xl={3}>
            <Card className="h-100">
              <CardBody>
                <div className="small text-muted">{item.label}</div>
                <div className={`fs-3 fw-bold text-${item.variant}`}>{item.value}</div>
              </CardBody>
            </Card>
          </Col>
        ))}
      </Row>

      <Card>
        <CardHeader className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <span className="fw-semibold">NW Form Başvuru Havuzu</span>
          <Badge bg="info">{filteredRows.length} kayıt</Badge>
        </CardHeader>
        <CardBody>
          <Row className="g-2 mb-3">
            <Col md={8}>
              <Form.Control
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ad, telefon, email, şehir veya pozisyona göre ara"
              />
            </Col>
            <Col md={4}>
              <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">Tüm durumlar</option>
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Form.Select>
            </Col>
          </Row>

          <div className="table-responsive">
            <Table hover className="mb-0 align-middle">
              <thead>
                <tr>
                  <th>Ad Soyad</th>
                  <th>İletişim</th>
                  <th>Pozisyon / Şehir</th>
                  <th>Durum</th>
                  <th>Analitik</th>
                  <th>Tarih</th>
                  <th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {tableMissing && (
                  <tr>
                    <td colSpan={7} className="text-center text-warning py-3">
                      CvSubmission tablosu bulunamadı. Tablo oluştuğunda başvurular burada listelenecek.
                    </td>
                  </tr>
                )}
                {!filteredRows.length && (
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-4">
                      Henüz başvuru bulunamadı.
                    </td>
                  </tr>
                )}
                {filteredRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div className="fw-semibold">{row.fullName}</div>
                      <div className="small text-muted">{row.cvOriginalFileName || 'CV adı yok'}</div>
                    </td>
                    <td>
                      <div>{row.phone}</div>
                      <div className="small text-muted">{row.email || '-'}</div>
                    </td>
                    <td>
                      <div>{row.position || '-'}</div>
                      <div className="small text-muted">{row.city || '-'}</div>
                    </td>
                    <td>
                      <div className="d-flex flex-column gap-1">
                        <Badge bg={statusVariant(row.status)}>{statusLabel(row.status)}</Badge>
                        <small className="text-muted">{row.source}</small>
                      </div>
                    </td>
                    <td>
                      <div className="small">Deneyim: {row.experienceYears ?? '-'}</div>
                      <div className="small text-muted">
                        {row.reviewedAt ? `İnceleme: ${new Date(row.reviewedAt).toLocaleDateString('tr-TR')}` : 'Henüz incelenmedi'}
                      </div>
                    </td>
                    <td>{new Date(row.createdAt).toLocaleString('tr-TR')}</td>
                    <td>
                      <div className="d-flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline-primary" onClick={() => setSelected(row)}>
                          Detay
                        </Button>
                        <Button
                          size="sm"
                          variant="outline-danger"
                          disabled={deletingId === row.id}
                          onClick={() => deleteRow(row.id)}
                        >
                          {deletingId === row.id ? 'Siliniyor...' : 'Sil'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </CardBody>
      </Card>

      <Modal show={!!selected} onHide={() => setSelected(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>Başvuru Detayı</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!selected ? null : (
            <Row className="g-3">
              <Col md={6}>
                <div className="small text-muted">Ad Soyad</div>
                <div className="fw-semibold">{selected.fullName}</div>
              </Col>
              <Col md={3}>
                <div className="small text-muted">Telefon</div>
                <div>{selected.phone}</div>
              </Col>
              <Col md={3}>
                <div className="small text-muted">Email</div>
                <div>{selected.email || '-'}</div>
              </Col>
              <Col md={4}>
                <div className="small text-muted">Pozisyon</div>
                <div>{selected.position || '-'}</div>
              </Col>
              <Col md={4}>
                <div className="small text-muted">Şehir</div>
                <div>{selected.city || '-'}</div>
              </Col>
              <Col md={4}>
                <div className="small text-muted">Deneyim Yılı</div>
                <div>{selected.experienceYears ?? '-'}</div>
              </Col>
              <Col md={12}>
                <Form.Label>Durum</Form.Label>
                <Form.Select
                  value={selected.status}
                  onChange={(e) => setSelected((prev) => (prev ? { ...prev, status: e.target.value } : prev))}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Form.Select>
              </Col>
              <Col md={12}>
                <Form.Label>İnceleme Notu</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={selected.reviewNote || ''}
                  onChange={(e) => setSelected((prev) => (prev ? { ...prev, reviewNote: e.target.value } : prev))}
                  placeholder="Başvuru hakkında iç not girin"
                />
              </Col>
              <Col md={12}>
                <div className="small text-muted">Geçmiş Kariyer</div>
                <div>{selected.careerHistory || '-'}</div>
              </Col>
              <Col md={12}>
                <div className="small text-muted">Gayrimenkul Deneyimi</div>
                <div>{selected.realEstateExperience || '-'}</div>
              </Col>
              <Col md={12}>
                <div className="small text-muted">Bağlantı Gücü</div>
                <div>{selected.networkStrength || '-'}</div>
              </Col>
              <Col md={12}>
                <div className="small text-muted">Kendisi Hakkında</div>
                <div>{selected.aboutSelf || '-'}</div>
              </Col>
              <Col md={12}>
                <div className="small text-muted">Kolay Bulduğu Alan</div>
                <div>{selected.easierFinding || '-'}</div>
              </Col>
              <Col md={6}>
                <div className="small text-muted">LinkedIn</div>
                <div>{selected.linkedinUrl ? <a href={selected.linkedinUrl} target="_blank" rel="noreferrer">{selected.linkedinUrl}</a> : '-'}</div>
              </Col>
              <Col md={6}>
                <div className="small text-muted">Portfolyo</div>
                <div>{selected.portfolioUrl ? <a href={selected.portfolioUrl} target="_blank" rel="noreferrer">{selected.portfolioUrl}</a> : '-'}</div>
              </Col>
              <Col md={12}>
                <div className="small text-muted">Ön Yazı</div>
                <div>{selected.coverLetter || '-'}</div>
              </Col>
            </Row>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setSelected(null)}>
            Kapat
          </Button>
          <Button
            variant="outline-danger"
            disabled={!selected || deletingId === selected.id}
            onClick={() => selected && deleteRow(selected.id)}
          >
            {selected && deletingId === selected.id ? 'Siliniyor...' : 'Başvuruyu Sil'}
          </Button>
          <Button
            disabled={!selected || saving}
            onClick={() =>
              selected &&
              persistUpdate(selected.id, {
                status: selected.status,
                reviewNote: selected.reviewNote || null,
              })
            }
          >
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
