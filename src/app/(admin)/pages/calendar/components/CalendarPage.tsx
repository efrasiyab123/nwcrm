'use client'
import { useEffect, useMemo, useState, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import listPlugin from '@fullcalendar/list'
import interactionPlugin from '@fullcalendar/interaction'
import trLocale from '@fullcalendar/core/locales/tr'
import { Alert, Badge, Button, Col, Form, Modal } from 'react-bootstrap'
import Link from 'next/link'
import MemberPicker from '@/components/crm/MemberPicker'
import type { StoredTask, TaskStatus } from '@/lib/task-store'

type Task = StoredTask & { assigneeNames?: string[] }
const statusLabels: Record<TaskStatus, string> = { NEW: 'Planlandı', IN_PROGRESS: 'Devam ediyor', DONE: 'Tamamlandı', ARCHIVED: 'Arşivlendi' }
const localInput = (value?: string) => {
  const d = value ? new Date(value) : new Date()
  return Number.isFinite(d.getTime()) ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''
}
async function request(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: 'no-store', ...init })
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || 'İşlem tamamlanamadı')
  return data
}
export default function CalendarPage() {
  const params = useSearchParams()
  const openedReminder = useRef('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [showDone, setShowDone] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [editing, setEditing] = useState<Task | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [assignees, setAssignees] = useState<string[]>([])
  const [status, setStatus] = useState<TaskStatus>('NEW')
  const reload = async () => {
    try {
      const t = await request('/api/tasks')
      setTasks(t)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yüklenemedi')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    void reload()
    const followUp = new URLSearchParams(window.location.search).get('followUp')
    if (followUp) {
      setTitle(followUp)
      setDueDate(localInput())
      setOpen(true)
    }
    const propertyId = new URLSearchParams(window.location.search).get('propertyId')
    if (propertyId) setDescription(`Mülk detayı: /property/details/${propertyId}`)
  }, [])
  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.status !== 'ARCHIVED' && (showDone || t.status !== 'DONE') && (!filter || (t.assigneeUserIds || [t.assigneeUserId]).includes(filter)),
      ),
    [tasks, filter, showDone],
  )
  const overdue = (t: Task) => !!t.dueDate && new Date(t.dueDate).getTime() < Date.now() && t.status !== 'DONE' && t.status !== 'ARCHIVED'
  const today = new Date().toLocaleDateString('tr-TR')
  const begin = (task?: Task, date?: string) => {
    setEditing(task || null)
    setTitle(task?.title || '')
    setDescription(task?.description || '')
    setDueDate(date || localInput(task?.dueDate))
    setAssignees(task?.assigneeUserIds || (task?.assigneeUserId ? [task.assigneeUserId] : []))
    setStatus(task?.status || 'NEW')
    setFormError('')
    setOpen(true)
  }
  useEffect(() => {
    const id = params.get('task')
    if (loading || !id || openedReminder.current === id) return
    openedReminder.current = id
    const task = tasks.find(t => t.id === id)
    if (task) begin(task)
    else setError('Hatırlatmadaki görev artık mevcut değil.')
  }, [params, tasks, loading])
  const patch = async (id: string, body: object) => {
    await request(`/api/tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    await reload()
  }
  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    const body = {
      title: title.trim(),
      description,
      dueDate: new Date(dueDate).toISOString(),
      assigneeUserIds: assignees,
      assigneeUserId: assignees[0] || '',
      taskType: editing?.taskType || 'Görüşme / Takip',
      ...(editing ? { status } : {}),
    }
    try {
      if (editing) await patch(editing.id, body)
      else {
        await request('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
        await reload()
      }
      setOpen(false)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Kaydedilemedi')
    } finally {
      setSaving(false)
    }
  }
  const quickStatus = async (next: TaskStatus) => {
    if (!editing) return
    setSaving(true)
    setFormError('')
    try {
      await patch(editing.id, { status: next })
      setOpen(false)
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Güncellenemedi')
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <Col xs={12}>
        <div className="crm-calendar-heading d-flex flex-wrap justify-content-between gap-3 mb-4">
          <div>
            <span className="text-primary small fw-semibold">EKİBİN GÜNÜ</span>
            <h3 className="mt-2 mb-1">Her işin bir zamanı var.</h3>
            <p className="text-muted mb-0">Görüşmeleri planlayın, işleri paylaştırın ve sonuçlarını takip edin.</p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link href="/panel/gorevler" className="btn btn-outline-secondary">
              İş panosu
            </Link>
            <Button onClick={() => begin()}>＋ Yeni görev</Button>
          </div>
        </div>
        {error && (
          <Alert variant="danger">
            {error}{' '}
            <Button size="sm" variant="outline-danger" onClick={reload}>
              Tekrar dene
            </Button>
          </Alert>
        )}
        <div className="crm-stats mb-4">
          {[
            ['Bugün', visible.filter((t) => t.dueDate && new Date(t.dueDate).toLocaleDateString('tr-TR') === today).length],
            ['Geciken', visible.filter(overdue).length],
            ['Tamamlanan', tasks.filter((t) => t.status === 'DONE' && (!filter || (t.assigneeUserIds || []).includes(filter))).length],
            ['Tarihsiz', visible.filter((t) => !t.dueDate).length],
          ].map(([label, count]) => (
            <div className="crm-stat" key={label}>
              <span className="text-muted small">{label}</span>
              <strong className="d-block fs-28">{count}</strong>
            </div>
          ))}
        </div>
      </Col>
      <Col xl={3}>
        <div className="crm-calendar-sidebar">
          <Form.Group controlId="calendar-person">
            <Form.Label>Sorumlu personel</Form.Label>
            <MemberPicker label="Tüm ekip / üye seç" value={filter ? [filter] : []} onChange={ids => setFilter(ids[0] || '')} />
          </Form.Group>
          <Form.Check
            className="my-3"
            id="calendar-done"
            label="Tamamlananları göster"
            checked={showDone}
            onChange={(e) => setShowDone(e.target.checked)}
          />
          <h5 className="mt-4">Öncelikli işler</h5>
          <p className="text-muted small">Gecikenler ve tarih bekleyenler</p>
          {visible
            .filter((t) => overdue(t) || !t.dueDate)
            .slice(0, 12)
            .map((t) => (
              <button key={t.id} className="crm-task-item text-start w-100 mb-2" onClick={() => begin(t)}>
                <span className="d-block fw-semibold">{t.title}</span>
                <small className={overdue(t) ? 'text-danger' : 'text-muted'}>
                  {t.dueDate ? new Date(t.dueDate).toLocaleString('tr-TR') : 'Tarih belirlenmedi'}
                </small>
                <small className="d-block text-muted">{t.assigneeNames?.join(', ') || 'Atanmamış'}</small>
              </button>
            ))}
          {!loading && !visible.some((t) => overdue(t) || !t.dueDate) && <p className="text-muted small">Bekleyen gecikmiş iş yok.</p>}
          <div className="d-flex flex-wrap gap-2 my-3">
            <Badge bg="primary">Planlandı</Badge>
            <Badge bg="warning" text="dark">
              Devam ediyor
            </Badge>
            <Badge bg="success">Tamamlandı</Badge>
            <Badge bg="danger">Gecikti</Badge>
          </div>
        </div>
      </Col>
      <Col xl={9}>
        <div className="crm-calendar">
          {loading ? (
            <p role="status">Takvim yükleniyor…</p>
          ) : (
            <FullCalendar
              plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
              locale={trLocale}
              initialView="dayGridMonth"
              firstDay={1}
              height="auto"
              nowIndicator
              dayMaxEvents={3}
              editable={!saving}
              eventDurationEditable={false}
              headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,listMonth' }}
              events={visible
                .filter((t) => t.dueDate)
                .map((t) => ({
                  id: t.id,
                  title: `${t.status === 'DONE' ? '✓ ' : ''}${t.title}`,
                  start: t.dueDate,
                  end: t.dueDate && t.durationMinutes ? new Date(Date.parse(t.dueDate) + t.durationMinutes * 60000).toISOString() : undefined,
                  allDay: t.dueDate?.length === 10,
                  backgroundColor: t.status === 'DONE' ? '#23865c' : overdue(t) ? '#c33b46' : t.status === 'IN_PROGRESS' ? '#956518' : '#007aff',
                  borderColor: 'transparent',
                }))}
              dateClick={(arg) => begin(undefined, arg.dateStr.length === 10 ? `${arg.dateStr}T09:00` : localInput(arg.dateStr))}
              eventClick={(arg) => begin(tasks.find((t) => t.id === arg.event.id))}
              eventDrop={async (arg) => {
                setSaving(true)
                try {
                  if (!arg.event.start) throw new Error('Geçersiz tarih')
                  await patch(arg.event.id, { dueDate: arg.event.start.toISOString() })
                } catch (e) {
                  arg.revert()
                  setError(e instanceof Error ? e.message : 'Tarih değiştirilemedi')
                } finally {
                  setSaving(false)
                }
              }}
            />
          )}
        </div>
      </Col>
      <Modal show={open} onHide={() => !saving && setOpen(false)} centered backdrop="static">
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? 'Görev & takip' : 'Yeni görev'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form id="calendar-task-form" onSubmit={save}>
            <fieldset disabled={saving}>
              {formError && <Alert variant="danger">{formError}</Alert>}
              <Form.Group controlId="task-title" className="mb-3">
                <Form.Label>Yapılacak iş</Form.Label>
                <Form.Control
                  required
                  maxLength={250}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ahmet Bey ile mülk görüşmesi"
                />
              </Form.Group>
              <Form.Group controlId="task-date" className="mb-3">
                <Form.Label>Tarih ve saat</Form.Label>
                <Form.Control type="datetime-local" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                <Form.Text>Yapılamayan işi yeni bir tarih seçerek erteleyebilirsiniz.</Form.Text>
              </Form.Group>
              <Form.Group controlId="task-assignees" className="mb-3">
                <Form.Label>Görevlendirilen personel</Form.Label>
                <MemberPicker label="Görevlendirilecek üyeleri seç" multiple value={assignees} onChange={setAssignees} disabled={saving} />
              </Form.Group>
              {editing && (
                <Form.Group controlId="task-status" className="mb-3">
                  <Form.Label>Durum</Form.Label>
                  <Form.Select value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
                    {Object.entries(statusLabels).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              )}
              <Form.Group controlId="task-description">
                <Form.Label>Notlar / erteleme nedeni</Form.Label>
                <Form.Control as="textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </Form.Group>
              {editing?.history?.length ? (
                <div className="mt-3 small">
                  <h6>İşlem geçmişi</h6>
                  {editing.history
                    .slice(-8)
                    .reverse()
                    .map((h, i) => (
                      <p key={i} className="text-muted mb-1">
                        {new Date(h.at).toLocaleString('tr-TR')} ·{' '}
                        {h.action === 'RESCHEDULED'
                          ? `Tarih değişti: ${h.previousDate ? new Date(h.previousDate).toLocaleString('tr-TR') : 'Tarihsiz'} → ${h.nextDate ? new Date(h.nextDate).toLocaleString('tr-TR') : 'Tarihsiz'}`
                          : h.status
                            ? statusLabels[h.status]
                            : h.action}
                      </p>
                    ))}
                </div>
              ) : null}
            </fieldset>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          {editing && editing.status !== 'DONE' && (
            <Button variant="success" disabled={saving} onClick={() => quickStatus('DONE')}>
              ✓ Yapıldı
            </Button>
          )}
          <Button variant="outline-secondary" disabled={saving} onClick={() => setOpen(false)}>
            Vazgeç
          </Button>
          <Button type="submit" form="calendar-task-form" disabled={saving}>
            {saving ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
