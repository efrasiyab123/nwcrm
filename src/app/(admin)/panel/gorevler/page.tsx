'use client'

import PageTitle from '@/components/PageTitle'
import { useEffect, useMemo, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Col,
  Form,
  Modal,
  ProgressBar,
  Row,
  Tab,
  Table,
  Tabs,
} from 'react-bootstrap'
import { toast } from 'react-toastify'

type TaskStatus = 'NEW' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED'
type TaskLabel = { name: string; color: string }
type ChecklistItem = { id: string; text: string; done: boolean }
type TaskComment = { id: string; userId: string; text: string; createdAt: string }

type TaskItem = {
  id: string
  boardId?: string
  title: string
  description?: string
  taskType: string
  status: TaskStatus
  assigneeUserId?: string
  assigneeUserIds?: string[]
  assigneeName?: string
  assigneeNames?: string[]
  attachments?: Array<{ name: string; url: string }>
  labels?: TaskLabel[]
  checklist?: ChecklistItem[]
  comments?: TaskComment[]
  dueDate?: string
  location?: string
  createdAt: string
  updatedAt: string
}

type UserItem = { id: string; name: string; email: string }

const TASK_TYPES = [
  'Ev Gosterme',
  'Fotograf Cekme',
  'Ilan Girisi',
  'Musteri Aramasi',
  'Sozlesme Hazirlama',
  'Tapu Evrak Takibi',
  'Saha Ziyareti',
  'Diger',
]
const LABELS: TaskLabel[] = [
  { name: 'Acil', color: '#dc3545' },
  { name: 'Tasarim', color: '#0d6efd' },
  { name: 'Saha', color: '#fd7e14' },
  { name: 'Evrak', color: '#6f42c1' },
  { name: 'Tamamlandi', color: '#198754' },
]

const STATUS_UI: Record<TaskStatus, { title: string; variant: string }> = {
  NEW: { title: 'Yeni Is', variant: 'primary' },
  IN_PROGRESS: { title: 'Yapiliyor', variant: 'warning' },
  DONE: { title: 'Tamamlandi', variant: 'success' },
  ARCHIVED: { title: 'Arsiv', variant: 'secondary' },
}

export default function GorevlerPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [users, setUsers] = useState<UserItem[]>([])
  const [loading, setLoading] = useState(false)
  const [activeView, setActiveView] = useState('kanban')
  const [selectedBoardId, setSelectedBoardId] = useState('default-board')
  const [boards, setBoards] = useState<Array<{ id: string; name: string }>>([{ id: 'default-board', name: 'Emlak Sitesi' }])
  const [newBoardName, setNewBoardName] = useState('')

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [taskType, setTaskType] = useState(TASK_TYPES[0])
  const [customTaskType, setCustomTaskType] = useState('')
  const [assigneeUserIds, setAssigneeUserIds] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string }>>([])
  const [dueDate, setDueDate] = useState('')
  const [location, setLocation] = useState('')
  const [selectedLabels, setSelectedLabels] = useState<string[]>([])
  const [checklistText, setChecklistText] = useState('')
  const [dragTaskId, setDragTaskId] = useState('')

  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [newChecklistItem, setNewChecklistItem] = useState('')

  const fetchTasks = async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/tasks', { cache: 'no-store' })
      const data = (await res.json().catch(() => [])) as TaskItem[]
      setTasks(Array.isArray(data) ? data : [])
    } finally {
      setLoading(false)
    }
  }

  const fetchUsers = async () => {
    const res = await fetch('/api/users', { cache: 'no-store' })
    const data = (await res.json().catch(() => [])) as Array<{
      id: string
      email: string
      firstName: string | null
      lastName: string | null
      isActive?: boolean
    }>
    const list = (Array.isArray(data) ? data : [])
      .filter((u) => u.isActive !== false)
      .map((u) => ({
        id: u.id,
        email: u.email,
        name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email,
      }))
    setUsers(list)
    if (!assigneeUserIds.length && list.length) setAssigneeUserIds([list[0].id])
  }

  useEffect(() => {
    fetchTasks()
    fetchUsers()
  }, [])

  useEffect(() => {
    const taskBoards = Array.from(
      new Set(tasks.map((t) => t.boardId || 'default-board').filter(Boolean)),
    ).map((id) => ({ id, name: id === 'default-board' ? 'Emlak Sitesi' : id.replace('board-', '').replaceAll('-', ' ') }))
    setBoards((prev) => {
      const merged = [...prev]
      taskBoards.forEach((b) => {
        if (!merged.some((x) => x.id === b.id)) merged.push(b)
      })
      return merged
    })
  }, [tasks])

  const boardTasks = useMemo(() => tasks.filter((t) => (t.boardId || 'default-board') === selectedBoardId), [tasks, selectedBoardId])

  const grouped = useMemo(
    () => ({
      NEW: boardTasks.filter((t) => t.status === 'NEW'),
      IN_PROGRESS: boardTasks.filter((t) => t.status === 'IN_PROGRESS'),
      DONE: boardTasks.filter((t) => t.status === 'DONE'),
      ARCHIVED: boardTasks.filter((t) => t.status === 'ARCHIVED'),
    }),
    [boardTasks],
  )

  const patchTask = async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) throw new Error('PATCH_FAILED')
    return res.json()
  }

  const handleAttachmentUpload = async (files: FileList | null, targetTask?: TaskItem) => {
    if (!files?.length) return
    const fd = new FormData()
    Array.from(files).forEach((f) => fd.append('files', f))
    setUploading(true)
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = (await res.json().catch(() => ({}))) as {
        error?: string
        files?: Array<{ originalName: string; url: string }>
      }
      if (!res.ok) {
        toast.error(data.error || 'Dosya yuklenemedi')
        return
      }
      const added = (data.files || []).map((f) => ({ name: f.originalName, url: f.url }))
      if (targetTask) {
        await patchTask(targetTask.id, { attachments: [...(targetTask.attachments || []), ...added] })
        await fetchTasks()
      } else {
        setAttachments((prev) => [...prev, ...added])
      }
    } finally {
      setUploading(false)
    }
  }

  const createTask = async () => {
    if (!title.trim()) {
      toast.error('Gorev basligi girin')
      return
    }
    const effectiveTaskType = taskType === 'Diger' ? customTaskType.trim() : taskType
    if (!effectiveTaskType) {
      toast.error('Diger seciminde gorev tipini yazin')
      return
    }
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        boardId: selectedBoardId,
        title: title.trim(),
        description: description.trim(),
        taskType: effectiveTaskType,
        assigneeUserIds,
        attachments,
        dueDate: dueDate || undefined,
        location: location.trim() || undefined,
        labels: LABELS.filter((l) => selectedLabels.includes(l.name)),
        checklist: checklistText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .map((text) => ({ id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text, done: false })),
      }),
    })
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    if (!res.ok) {
      toast.error(data.error || 'Gorev olusturulamadi')
      return
    }
    setTitle('')
    setDescription('')
    setCustomTaskType('')
    setAttachments([])
    setDueDate('')
    setLocation('')
    setSelectedLabels([])
    setChecklistText('')
    toast.success('Gorev olusturuldu')
    setShowCreateModal(false)
    fetchTasks()
  }

  const moveTask = async (task: TaskItem, status: TaskStatus) => {
    try {
      await patchTask(task.id, { status })
      fetchTasks()
    } catch {
      toast.error('Durum guncellenemedi')
    }
  }

  const createBoard = () => {
    const name = newBoardName.trim()
    if (!name) return
    const id = `board-${name.toLowerCase().replaceAll(/\s+/g, '-')}`
    if (boards.some((b) => b.id === id)) {
      toast.info('Bu pano zaten var')
      return
    }
    setBoards((prev) => [...prev, { id, name }])
    setSelectedBoardId(id)
    setNewBoardName('')
  }

  const openTaskDetail = (task: TaskItem) => {
    setSelectedTask(task)
    setShowDetail(true)
  }

  const checklistProgress = (task: TaskItem) => {
    const total = task.checklist?.length || 0
    if (!total) return 0
    const done = task.checklist?.filter((c) => c.done).length || 0
    return Math.round((done / total) * 100)
  }

  const formatDate = (d?: string) => {
    if (!d) return '-'
    const dt = new Date(d)
    if (Number.isNaN(dt.getTime())) return '-'
    return dt.toLocaleDateString('tr-TR')
  }

  const isOverdue = (task: TaskItem) => {
    if (!task.dueDate) return false
    return new Date(task.dueDate).getTime() < Date.now() && task.status !== 'DONE' && task.status !== 'ARCHIVED'
  }

  const isToday = (d?: string) => {
    if (!d) return false
    const dt = new Date(d)
    if (Number.isNaN(dt.getTime())) return false
    const now = new Date()
    return (
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate()
    )
  }

  const isThisWeek = (d?: string) => {
    if (!d) return false
    const dt = new Date(d)
    if (Number.isNaN(dt.getTime())) return false
    const now = new Date()
    const day = now.getDay() === 0 ? 7 : now.getDay()
    const start = new Date(now)
    start.setDate(now.getDate() - day + 1)
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(start.getDate() + 6)
    end.setHours(23, 59, 59, 999)
    return dt >= start && dt <= end
  }

  const agendaRows = useMemo(() => {
    const withDate = boardTasks
      .filter((t) => !!t.dueDate)
      .sort((a, b) => new Date(a.dueDate || '').getTime() - new Date(b.dueDate || '').getTime())

    return withDate.map((t) => {
      let grup = 'Gelecek'
      if (isOverdue(t)) grup = 'Geciken'
      else if (isToday(t.dueDate)) grup = 'Bugun'
      else if (isThisWeek(t.dueDate)) grup = 'Bu Hafta'
      return { ...t, grup }
    })
  }, [boardTasks])

  const onDropToStatus = async (status: TaskStatus) => {
    if (!dragTaskId) return
    const task = boardTasks.find((t) => t.id === dragTaskId)
    if (!task || task.status === status) return
    await moveTask(task, status)
    setDragTaskId('')
  }

  const updateSelectedTask = async (payload: Record<string, unknown>) => {
    if (!selectedTask) return
    try {
      const updated = (await patchTask(selectedTask.id, payload)) as TaskItem
      setSelectedTask(updated)
      fetchTasks()
    } catch {
      toast.error('Guncelleme basarisiz')
    }
  }

  const renderTaskCard = (task: TaskItem) => (
    <Card
      key={task.id}
      className="mb-2 border shadow-sm"
      draggable
      onDragStart={() => setDragTaskId(task.id)}
      style={{ cursor: 'grab' }}
    >
      <CardBody className="p-3">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <div>
            <div className="fw-semibold">{task.title}</div>
            <div className="small text-muted">{task.taskType}</div>
          </div>
          <Badge bg={`${STATUS_UI[task.status].variant}-subtle`} text="dark">
            {STATUS_UI[task.status].title}
          </Badge>
        </div>
        {task.description ? <div className="small mb-2">{task.description}</div> : null}
        {!!task.labels?.length && (
          <div className="d-flex gap-1 flex-wrap mb-2">
            {task.labels.map((l) => (
              <span key={`${task.id}-${l.name}`} className="badge" style={{ background: l.color }}>
                {l.name}
              </span>
            ))}
          </div>
        )}
        <div className="small text-muted mb-2">Atanan: {(task.assigneeNames || []).join(', ') || task.assigneeName || 'Atanmamis'}</div>
        <div className="small text-muted mb-2">
          Son Tarih:{' '}
          <span className={isOverdue(task) ? 'text-danger fw-semibold' : ''}>{formatDate(task.dueDate)}</span>
        </div>
        {!!task.checklist?.length && (
          <div className="mb-2">
            <div className="small text-muted mb-1">Checklist % {checklistProgress(task)}</div>
            <ProgressBar now={checklistProgress(task)} style={{ height: 6 }} />
          </div>
        )}
        {!!task.attachments?.length && (
          <div className="d-flex flex-wrap gap-1 mb-2">
            {task.attachments.map((a) => (
              <a
                key={`${task.id}-${a.url}`}
                className="badge text-bg-light border text-decoration-none"
                href={a.url}
                target="_blank"
                rel="noreferrer"
              >
                {a.name}
              </a>
            ))}
          </div>
        )}
        <div className="d-flex gap-1 flex-wrap">
          <Button size="sm" variant="light" onClick={() => openTaskDetail(task)}>
            Detay
          </Button>
          {task.status !== 'NEW' && (
            <Button size="sm" variant="outline-primary" onClick={() => moveTask(task, 'NEW')}>
              Yeni
            </Button>
          )}
          {task.status !== 'IN_PROGRESS' && (
            <Button size="sm" variant="outline-warning" onClick={() => moveTask(task, 'IN_PROGRESS')}>
              Yapiliyor
            </Button>
          )}
          {task.status !== 'DONE' && (
            <Button size="sm" variant="outline-success" onClick={() => moveTask(task, 'DONE')}>
              Tamamlandi
            </Button>
          )}
          {task.status !== 'ARCHIVED' && (
            <Button size="sm" variant="outline-secondary" onClick={() => moveTask(task, 'ARCHIVED')}>
              Arsive At
            </Button>
          )}
        </div>
      </CardBody>
    </Card>
  )

  return (
    <>
      <PageTitle title="Görevler / İş Takibi" subName="Yönetim" />
      <Row className="g-3">
        <Col xl={12}>
          <Card>
            <CardHeader>
              <Row className="g-2 align-items-center">
                <Col md={12} className="d-grid d-md-flex justify-content-md-end">
                  <Button onClick={() => setShowCreateModal(true)}>+ Yeni Kart</Button>
                </Col>
              </Row>
            </CardHeader>
            <CardBody>
              <Tabs activeKey={activeView} onSelect={(k) => setActiveView(k || 'kanban')} className="mb-3">
                <Tab eventKey="kanban" title="Kanban">
                  <Row className="g-3">
                    {(['NEW', 'IN_PROGRESS', 'DONE', 'ARCHIVED'] as TaskStatus[]).map((status) => (
                      <Col xl={3} md={6} key={status}>
                        <Card
                          className="h-100"
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => onDropToStatus(status)}
                          style={{ minHeight: 460 }}
                        >
                          <CardHeader className="d-flex justify-content-between align-items-center">
                            <CardTitle as="h6" className="mb-0">
                              {STATUS_UI[status].title}
                            </CardTitle>
                            <Badge bg={`${STATUS_UI[status].variant}-subtle`} text="dark">
                              {grouped[status].length}
                            </Badge>
                          </CardHeader>
                          <CardBody style={{ maxHeight: 520, overflowY: 'auto' }}>
                            {loading ? (
                              <div className="text-muted small">Yukleniyor...</div>
                            ) : grouped[status].length ? (
                              grouped[status].map(renderTaskCard)
                            ) : (
                              <div className="text-muted small">Bu asamada gorev yok.</div>
                            )}
                          </CardBody>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                </Tab>
                <Tab eventKey="calendar" title="Ajanda / Takvim">
                  <Table responsive hover>
                    <thead>
                      <tr>
                        <th>Ajanda Grubu</th>
                        <th>Gorev</th>
                        <th>Is Tipi</th>
                        <th>Tarih</th>
                        <th>Durum</th>
                        <th>Atanan Personel</th>
                        <th>Konum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {agendaRows.length === 0 && (
                        <tr>
                          <td colSpan={7} className="text-muted">
                            Ajanda kaydi yok. Yeni kart eklerken tarih verdiginde burada otomatik gorunur.
                          </td>
                        </tr>
                      )}
                      {agendaRows.map((t) => (
                        <tr key={t.id} onClick={() => openTaskDetail(t)} style={{ cursor: 'pointer' }}>
                          <td>
                            <Badge bg={t.grup === 'Geciken' ? 'danger' : t.grup === 'Bugun' ? 'primary' : t.grup === 'Bu Hafta' ? 'warning' : 'secondary'}>
                              {t.grup}
                            </Badge>
                          </td>
                          <td>{t.title}</td>
                          <td>{t.taskType}</td>
                          <td className={isOverdue(t) ? 'text-danger fw-semibold' : ''}>{formatDate(t.dueDate)}</td>
                          <td>{STATUS_UI[t.status].title}</td>
                          <td>{(t.assigneeNames || []).join(', ') || '-'}</td>
                          <td>{t.location || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Tab>
                <Tab eventKey="table" title="Tablo">
                  <Table responsive striped hover>
                    <thead>
                      <tr>
                        <th>Baslik</th>
                        <th>Tip</th>
                        <th>Durum</th>
                        <th>Checklist</th>
                        <th>Ek</th>
                        <th>Islem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {boardTasks.map((t) => (
                        <tr key={t.id}>
                          <td>{t.title}</td>
                          <td>{t.taskType}</td>
                          <td>{STATUS_UI[t.status].title}</td>
                          <td>% {checklistProgress(t)}</td>
                          <td>{t.attachments?.length || 0}</td>
                          <td>
                            <Button size="sm" variant="outline-dark" onClick={() => openTaskDetail(t)}>
                              Ac
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </Tab>
                <Tab eventKey="map" title="Harita">
                  <Row className="g-2">
                    {boardTasks
                      .filter((t) => t.location)
                      .map((t) => (
                        <Col md={6} key={t.id}>
                          <Card className="border">
                            <CardBody>
                              <div className="fw-semibold">{t.title}</div>
                              <div className="small text-muted mb-2">{t.location}</div>
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.location || '')}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-sm btn-outline-primary"
                              >
                                Haritada Ac
                              </a>
                            </CardBody>
                          </Card>
                        </Col>
                      ))}
                  </Row>
                </Tab>
                <Tab eventKey="dashboard" title="Dashboard">
                  <Row className="g-3">
                    <Col md={3}>
                      <Card>
                        <CardBody>
                          <div className="text-muted small">Toplam Kart</div>
                          <h4 className="mb-0">{boardTasks.length}</h4>
                        </CardBody>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card>
                        <CardBody>
                          <div className="text-muted small">Tamamlanan</div>
                          <h4 className="mb-0">{grouped.DONE.length}</h4>
                        </CardBody>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card>
                        <CardBody>
                          <div className="text-muted small">Geciken</div>
                          <h4 className="mb-0">{boardTasks.filter(isOverdue).length}</h4>
                        </CardBody>
                      </Card>
                    </Col>
                    <Col md={3}>
                      <Card>
                        <CardBody>
                          <div className="text-muted small">Arsivlenen</div>
                          <h4 className="mb-0">{grouped.ARCHIVED.length}</h4>
                        </CardBody>
                      </Card>
                    </Col>
                  </Row>
                </Tab>
              </Tabs>
            </CardBody>
          </Card>
        </Col>
      </Row>

      <Modal show={showDetail} onHide={() => setShowDetail(false)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title>{selectedTask?.title || 'Kart Detayi'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {!selectedTask ? null : (
            <Row className="g-3">
              <Col md={12}>
                <Form.Label>Aciklama (Markdown destekli metin)</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={selectedTask.description || ''}
                  onChange={(e) => setSelectedTask({ ...selectedTask, description: e.target.value })}
                  onBlur={() => updateSelectedTask({ description: selectedTask.description || '' })}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Son Tarih</Form.Label>
                <Form.Control
                  type="date"
                  value={selectedTask.dueDate || ''}
                  onChange={(e) => {
                    const next = e.target.value
                    setSelectedTask({ ...selectedTask, dueDate: next })
                    updateSelectedTask({ dueDate: next || undefined })
                  }}
                />
              </Col>
              <Col md={6}>
                <Form.Label>Konum</Form.Label>
                <Form.Control
                  value={selectedTask.location || ''}
                  onChange={(e) => setSelectedTask({ ...selectedTask, location: e.target.value })}
                  onBlur={() => updateSelectedTask({ location: selectedTask.location || '' })}
                />
              </Col>
              <Col md={12}>
                <div className="d-flex gap-2 flex-wrap mb-2">
                  {LABELS.map((l) => {
                    const checked = !!selectedTask.labels?.some((x) => x.name === l.name)
                    return (
                      <Button
                        key={l.name}
                        size="sm"
                        variant={checked ? 'dark' : 'outline-secondary'}
                        onClick={() => {
                          const current = selectedTask.labels || []
                          const next = checked ? current.filter((x) => x.name !== l.name) : [...current, l]
                          setSelectedTask({ ...selectedTask, labels: next })
                          updateSelectedTask({ labels: next })
                        }}
                      >
                        <span className="me-1 d-inline-block rounded-circle" style={{ width: 8, height: 8, background: l.color }} />
                        {l.name}
                      </Button>
                    )
                  })}
                </div>
              </Col>
              <Col md={12}>
                <div className="fw-semibold mb-2">Checklist</div>
                {(selectedTask.checklist || []).map((c) => (
                  <Form.Check
                    key={c.id}
                    type="checkbox"
                    className="mb-1"
                    checked={c.done}
                    label={c.text}
                    onChange={(e) => {
                      const next = (selectedTask.checklist || []).map((x) => (x.id === c.id ? { ...x, done: e.target.checked } : x))
                      setSelectedTask({ ...selectedTask, checklist: next })
                      updateSelectedTask({ checklist: next })
                    }}
                  />
                ))}
                <div className="d-flex gap-2 mt-2">
                  <Form.Control
                    placeholder="Yeni checklist maddesi"
                    value={newChecklistItem}
                    onChange={(e) => setNewChecklistItem(e.target.value)}
                  />
                  <Button
                    variant="outline-primary"
                    onClick={() => {
                      if (!newChecklistItem.trim()) return
                      const next = [
                        ...(selectedTask.checklist || []),
                        { id: `cl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text: newChecklistItem.trim(), done: false },
                      ]
                      setSelectedTask({ ...selectedTask, checklist: next })
                      setNewChecklistItem('')
                      updateSelectedTask({ checklist: next })
                    }}
                  >
                    Ekle
                  </Button>
                </div>
              </Col>
              <Col md={12}>
                <Form.Label>Karta dosya ekle</Form.Label>
                <Form.Control type="file" multiple onChange={(e) => handleAttachmentUpload(e.target.files, selectedTask)} />
              </Col>
              <Col md={12}>
                <div className="fw-semibold mb-2">Yorumlar</div>
                {(selectedTask.comments || []).map((c) => (
                  <Card key={c.id} className="mb-2 border">
                    <CardBody className="py-2">
                      <div className="small">{c.text}</div>
                      <div className="small text-muted">{formatDate(c.createdAt)}</div>
                    </CardBody>
                  </Card>
                ))}
                <div className="d-flex gap-2">
                  <Form.Control placeholder="Yorum yaz (@isim destekli)" value={commentText} onChange={(e) => setCommentText(e.target.value)} />
                  <Button
                    variant="outline-dark"
                    onClick={() => {
                      if (!selectedTask || !commentText.trim()) return
                      const next = [
                        ...(selectedTask.comments || []),
                        {
                          id: `cm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                          userId: 'current-user',
                          text: commentText.trim(),
                          createdAt: new Date().toISOString(),
                        },
                      ]
                      setSelectedTask({ ...selectedTask, comments: next })
                      setCommentText('')
                      updateSelectedTask({ comments: next })
                    }}
                  >
                    Gonder
                  </Button>
                </div>
              </Col>
            </Row>
          )}
        </Modal.Body>
      </Modal>

      <Modal show={showCreateModal} onHide={() => setShowCreateModal(false)} size="xl" centered>
        <Modal.Header closeButton>
          <Modal.Title>Yeni Kart Olustur</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Row className="g-2">
            <Col md={3}>
              <Form.Control placeholder="Gorev basligi" value={title} onChange={(e) => setTitle(e.target.value)} />
            </Col>
            <Col md={taskType === 'Diger' ? 2 : 3}>
              <Form.Select
                value={taskType}
                onChange={(e) => {
                  const next = e.target.value
                  setTaskType(next)
                  if (next !== 'Diger') setCustomTaskType('')
                }}
              >
                {TASK_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Form.Select>
            </Col>
            {taskType === 'Diger' && (
              <Col md={2}>
                <Form.Control
                  placeholder="Gorev tipini yazin (ornek: Anahtar Teslimi)"
                  value={customTaskType}
                  onChange={(e) => setCustomTaskType(e.target.value)}
                />
              </Col>
            )}
            <Col md={4}>
              <Form.Select
                multiple
                value={assigneeUserIds}
                onChange={(e) => setAssigneeUserIds(Array.from(e.target.selectedOptions).map((opt) => opt.value).filter(Boolean))}
                style={{ minHeight: 86 }}
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </Form.Select>
              <div className="small text-muted mt-1">Ctrl/Cmd ile 2-3+ personel secilebilir</div>
            </Col>
            <Col md={12}>
              <Form.Control placeholder="Aciklama (opsiyonel)" value={description} onChange={(e) => setDescription(e.target.value)} />
            </Col>
            <Col md={3}>
              <Form.Control type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </Col>
            <Col md={3}>
              <Form.Control placeholder="Konum (Map View icin)" value={location} onChange={(e) => setLocation(e.target.value)} />
            </Col>
            <Col md={6}>
              <div className="d-flex gap-2 flex-wrap">
                {LABELS.map((l) => (
                  <Button
                    key={l.name}
                    size="sm"
                    variant={selectedLabels.includes(l.name) ? 'dark' : 'outline-secondary'}
                    onClick={() =>
                      setSelectedLabels((prev) => (prev.includes(l.name) ? prev.filter((x) => x !== l.name) : [...prev, l.name]))
                    }
                  >
                    <span className="me-1 d-inline-block rounded-circle" style={{ width: 8, height: 8, background: l.color }} />
                    {l.name}
                  </Button>
                ))}
              </div>
            </Col>
            <Col md={12}>
              <Form.Control
                as="textarea"
                rows={2}
                placeholder="Checklist satirlari (her satir 1 alt gorev)"
                value={checklistText}
                onChange={(e) => setChecklistText(e.target.value)}
              />
            </Col>
            <Col md={12}>
              <Form.Label className="mb-1">Ek Dosyalar (PDF, gorsel, Word, Excel)</Form.Label>
              <Form.Control type="file" multiple onChange={(e) => handleAttachmentUpload(e.target.files)} />
              {uploading && <div className="small text-muted mt-1">Dosyalar yukleniyor...</div>}
              {!!attachments.length && (
                <div className="d-flex flex-wrap gap-1 mt-2">
                  {attachments.map((a) => (
                    <span key={`new-${a.url}`} className="badge text-bg-light border">
                      {a.name}
                    </span>
                  ))}
                </div>
              )}
            </Col>
          </Row>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline-secondary" onClick={() => setShowCreateModal(false)}>
            Vazgec
          </Button>
          <Button onClick={createTask} disabled={uploading}>
            Gorev Ekle
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  )
}
