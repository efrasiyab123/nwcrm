'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Badge, Button, ButtonGroup, Card, CardBody, CardHeader } from 'react-bootstrap'
import { toast } from 'react-toastify'
import IconifyIcon from '@/components/wrappers/IconifyIcon'

export type ReminderItem = {
  id: string
  title: string
  description: string
  taskType: string
  dueDate: string | null
  customer: { id: string; adSoyad: string; telefon: string } | null
}

const DAY = 86400000
const TYPE_LABEL: Record<string, string> = {
  'Musteri Aramasi': 'Arama',
  'Ev Gosterme': 'Gösterim',
  'Saha Ziyareti': 'Saha',
  'Sozlesme Hazirlama': 'Evrak',
}
const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const when = (iso: string) => new Date(iso).toLocaleString('tr-TR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

function group(items: ReminderItem[]) {
  const today = startOfToday()
  const now = Date.now()
  const groups: Array<{ key: string; label: string; tone: string; items: ReminderItem[] }> = [
    { key: 'late', label: 'Zamanı geçti', tone: 'danger', items: [] },
    { key: 'today', label: 'Bugün', tone: 'warning', items: [] },
    { key: 'tomorrow', label: 'Yarın', tone: 'primary', items: [] },
    { key: 'later', label: 'Daha sonra', tone: 'secondary', items: [] },
    { key: 'none', label: 'Tarihsiz', tone: 'light', items: [] },
  ]
  const sorted = items.slice().sort((a, b) => (a.dueDate ? Date.parse(a.dueDate) : Infinity) - (b.dueDate ? Date.parse(b.dueDate) : Infinity))
  for (const item of sorted) {
    const due = item.dueDate ? Date.parse(item.dueDate) : NaN
    const index = !Number.isFinite(due) ? 4 : due < now ? 0 : due < today + DAY ? 1 : due < today + 2 * DAY ? 2 : 3
    groups[index].items.push(item)
  }
  return groups.filter((g) => g.items.length)
}

export default function RemindersView({ items }: { items: ReminderItem[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const groups = group(items)

  async function patch(id: string, body: Record<string, string>, message: string) {
    setBusy(id)
    try {
      const r = await fetch(`/api/tasks/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || 'Güncellenemedi')
      toast.success(message)
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Güncellenemedi')
    } finally {
      setBusy(null)
    }
  }
  // Postponing a late reminder moves it to 10:00 on the target day; a future one keeps its time.
  const postpone = (item: ReminderItem, days: number) => {
    const future = item.dueDate && Date.parse(item.dueDate) > Date.now()
    const next = new Date((future ? Date.parse(item.dueDate!) : Date.now()) + days * DAY)
    if (!future) next.setHours(10, 0, 0, 0)
    void patch(item.id, { dueDate: next.toISOString() }, days === 1 ? 'Yarına ertelendi' : '1 hafta ertelendi')
  }

  return (
    <>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        {groups.map((g) => (
          <Badge key={g.key} bg={g.tone} text={g.tone === 'light' || g.tone === 'warning' ? 'dark' : undefined} className="fs-6 fw-normal">
            {g.label}: {g.items.length}
          </Badge>
        ))}
        <span className="ms-auto d-flex gap-2 d-print-none">
          <Link href="/panel/crm/ozetim" className="btn btn-sm btn-outline-secondary">
            Özetim
          </Link>
          <Button size="sm" variant="primary" onClick={() => window.print()}>
            <IconifyIcon icon="solar:printer-minimalistic-linear" className="me-1" /> Yazdır
          </Button>
        </span>
      </div>

      {!items.length && (
        <Card className="border-0 shadow-sm">
          <CardBody className="text-center text-muted py-5">
            Açık hatırlatmanız yok. Müşteri profilindeki <strong>Hatırlatma</strong> butonuyla yeni bir tane kurabilirsiniz.
          </CardBody>
        </Card>
      )}

      {groups.map((g) => (
        <Card key={g.key} className="border-0 shadow-sm mb-3">
          <CardHeader className={`bg-transparent border-bottom py-2 fw-semibold ${g.key === 'late' ? 'text-danger' : ''}`}>
            {g.label} ({g.items.length})
          </CardHeader>
          <CardBody className="p-0">
            <ul className="list-group list-group-flush">
              {g.items.map((item) => (
                <li key={item.id} className="list-group-item d-flex flex-wrap gap-3 align-items-center">
                  <div style={{ minWidth: 130 }} className={g.key === 'late' ? 'text-danger fw-medium small' : 'small text-muted'}>
                    {item.dueDate ? when(item.dueDate) : 'Tarihsiz'}
                  </div>
                  <div className="flex-grow-1">
                    <div className="fw-medium">
                      {item.title}
                      {TYPE_LABEL[item.taskType] && (
                        <Badge bg="light" text="dark" className="ms-2 fw-normal">
                          {TYPE_LABEL[item.taskType]}
                        </Badge>
                      )}
                    </div>
                    {item.customer && (
                      <div className="small">
                        <Link href={`/customers/details?id=${item.customer.id}`}>{item.customer.adSoyad}</Link>
                        <a href={`tel:${item.customer.telefon.replace(/\s/g, '')}`} className="text-muted ms-2">
                          {item.customer.telefon}
                        </a>
                      </div>
                    )}
                    {item.description && <div className="small text-muted">{item.description}</div>}
                  </div>
                  <ButtonGroup size="sm" className="d-print-none">
                    <Button variant="success" disabled={busy === item.id} onClick={() => patch(item.id, { status: 'DONE' }, 'Tamamlandı')}>
                      <IconifyIcon icon="solar:check-circle-linear" className="me-1" /> Yapıldı
                    </Button>
                    <Button variant="outline-secondary" disabled={busy === item.id} onClick={() => postpone(item, 1)}>
                      Yarın
                    </Button>
                    <Button variant="outline-secondary" disabled={busy === item.id} onClick={() => postpone(item, 7)}>
                      +1 hafta
                    </Button>
                  </ButtonGroup>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ))}
    </>
  )
}
