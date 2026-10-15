import { prisma } from '@/lib/db'
import { talepSummary } from '@/lib/talep-summary'

export { PERIODS, formatYmd, resolvePeriod, type Period } from '@/lib/report-period'
import type { TalepItem, TimelineEntry } from '@/app/(admin)/customers/add/types/talep'

// What one staff member did with customers in a period: who they added, talked to,
// which requests and exchange (takas) offers they recorded, and what is still open.
// Bulk phone-book imports are counted separately so they do not flood the report.

export type ActivityKind = 'CUSTOMER' | 'REQUEST' | 'EXCHANGE' | 'OFFER' | 'NOTE' | 'MEETING' | 'REMINDER' | 'UPDATE'
export type ActivityEvent = { at: string; kind: ActivityKind; text: string }
export type ActivityTag = 'YENI' | 'ARIYOR' | 'TAKAS' | 'SUNDU' | 'HATIRLATMA'
export type ActivityRow = {
  customer: { id: string; adSoyad: string; telefon: string; kaynak: string | null }
  events: ActivityEvent[]
  tags: ActivityTag[]
  arayisi: string[]
  sundugu: string[]
  sonraki: { title: string; dueDate: string; overdue: boolean } | null
  lastAt: string
}
export type ActivityReport = {
  user: { id: string; name: string }
  from: string
  to: string
  label: string
  rows: ActivityRow[]
  importedCount: number
  generatedAt: string
  summary: Record<ActivityTag | 'KISI' | 'GORUSME' | 'GECIKEN', number>
}

type TaskData = { title?: string; dueDate?: string; status?: string; createdAt?: string; createdByUserId?: string; assigneeUserIds?: string[]; assigneeUserId?: string }
const openTask = (t: TaskData) => t.status !== 'DONE' && t.status !== 'ARCHIVED'
const mine = (t: TaskData, userId: string) => t.createdByUserId === userId || t.assigneeUserId === userId || !!t.assigneeUserIds?.includes(userId)
const price = (value: { toString(): string } | null, currency: string) =>
  value == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value.toString()))
const stripAuthor = (text: string) => text.replace(/ — [^—]+$/, '')

export async function buildActivityReport(userId: string, range: { from: Date; to: Date }, label: string): Promise<ActivityReport> {
  const between = { gte: range.from, lt: range.to }
  const [user, logs, offers, meetings, taskRows] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, firstName: true, lastName: true, email: true } }),
    prisma.personnelActionLog.findMany({
      where: { userId, entityType: 'CUSTOMER', createdAt: between, action: { in: ['CUSTOMER_CREATED', 'CUSTOMER_UPDATED', 'CUSTOMER_REQUEST_ADDED', 'CUSTOMER_REQUEST_UPDATED', 'CUSTOMER_NOTE_ADDED'] } },
      select: { action: true, entityId: true, payload: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.customerPropertyOffer.findMany({
      where: { createdById: userId, createdAt: between },
      select: { id: true, customerId: true, title: true, price: true, currency: true, transactionType: true, createdAt: true },
    }),
    prisma.crmMeeting.findMany({
      where: { actorId: userId, occurredAt: between },
      select: { customerId: true, occurredAt: true, notes: true, kind: true, _count: { select: { properties: true } } },
    }),
    prisma.crmTask.findMany({ where: { customerId: { not: null } }, select: { id: true, customerId: true, data: true } }),
  ])
  if (!user) throw new Error('Personel bulunamadı')

  const imported = logs.filter((l) => l.action === 'CUSTOMER_CREATED' && (l.payload as { source?: string } | null)?.source === 'vcf_import')
  const importedIds = new Set(imported.map((l) => l.entityId))
  const usable = logs.filter((l) => l.entityId && !(l.action === 'CUSTOMER_CREATED' && importedIds.has(l.entityId)))
  const tasks = taskRows.map((t) => ({ id: t.id, customerId: t.customerId!, data: (t.data || {}) as TaskData }))
  const createdTasks = tasks.filter((t) => t.data.createdByUserId === userId && t.data.createdAt && Date.parse(t.data.createdAt) >= range.from.getTime() && Date.parse(t.data.createdAt) < range.to.getTime())

  const customerIds = [
    ...new Set([...usable.map((l) => l.entityId!), ...offers.map((o) => o.customerId), ...meetings.map((m) => m.customerId), ...createdTasks.map((t) => t.customerId)]),
  ]
  const [customers, allOffers] = await Promise.all([
    prisma.customer.findMany({ where: { id: { in: customerIds } }, select: { id: true, adSoyad: true, telefon: true, kaynak: true, talepler: true, timeline: true } }),
    prisma.customerPropertyOffer.findMany({
      where: { customerId: { in: customerIds }, status: { not: 'ARCHIVED' } },
      select: { id: true, customerId: true, title: true, price: true, currency: true },
    }),
  ])
  const byId = new Map(customers.map((c) => [c.id, c]))
  const offerTitle = new Map(allOffers.map((o) => [o.id, o.title]))
  const events = new Map<string, ActivityEvent[]>()
  const push = (customerId: string, at: Date, kind: ActivityKind, text: string) => {
    if (!byId.has(customerId)) return
    const list = events.get(customerId) || []
    list.push({ at: at.toISOString(), kind, text })
    events.set(customerId, list)
  }
  const created = new Set<string>()
  const exchangeOffers = new Set<string>()

  for (const log of usable) {
    const c = byId.get(log.entityId!)
    if (!c) continue
    const payload = (log.payload || {}) as { talepId?: string; takasTeklifId?: string | null; noteId?: string }
    const talepler = (Array.isArray(c.talepler) ? c.talepler : []) as Array<Partial<TalepItem> & { id?: string }>
    if (log.action === 'CUSTOMER_CREATED') {
      created.add(c.id)
      push(c.id, log.createdAt, 'CUSTOMER', `Müşteri kaydı açıldı${c.kaynak ? ` (${c.kaynak})` : ''}`)
    } else if (log.action === 'CUSTOMER_REQUEST_ADDED' || log.action === 'CUSTOMER_REQUEST_UPDATED') {
      const t = talepler.find((x) => x.id === payload.talepId)
      const what = t ? talepSummary(t) : 'talep'
      if (payload.takasTeklifId) {
        exchangeOffers.add(payload.takasTeklifId)
        push(c.id, log.createdAt, 'EXCHANGE', `Takas: ${offerTitle.get(payload.takasTeklifId) || 'mülkünü'} verip ${what} arıyor`)
      } else push(c.id, log.createdAt, 'REQUEST', `${log.action === 'CUSTOMER_REQUEST_UPDATED' ? 'Talep güncellendi' : 'Yer arıyor'}: ${what}`)
    } else if (log.action === 'CUSTOMER_NOTE_ADDED') {
      const note = ((Array.isArray(c.timeline) ? c.timeline : []) as TimelineEntry[]).find((e) => e.id === payload.noteId)
      push(c.id, log.createdAt, 'NOTE', note ? stripAuthor(note.text) : 'Görüşme notu eklendi')
    } else if (log.action === 'CUSTOMER_UPDATED') push(c.id, log.createdAt, 'UPDATE', 'Müşteri bilgileri güncellendi')
  }
  for (const o of offers) {
    if (exchangeOffers.has(o.id)) continue
    push(o.customerId, o.createdAt, 'OFFER', `${o.transactionType === 'RENT' ? 'Kiraya veriyor' : 'Satıyor'}: ${o.title}${o.price ? ` · ${price(o.price, o.currency)}` : ''}`)
  }
  for (const m of meetings) {
    const shown = m._count.properties ? `, ${m._count.properties} mülk gösterildi` : ''
    push(m.customerId, m.occurredAt, 'MEETING', `Görüşme${shown}${m.notes ? `: ${m.notes.slice(0, 200)}` : ''}`)
  }
  for (const t of createdTasks) {
    const name = byId.get(t.customerId)?.adSoyad
    const title = (t.data.title || 'görev').replace(name ? `${name}: ` : '', '')
    push(t.customerId, new Date(t.data.createdAt!), 'REMINDER', `Hatırlatma kuruldu: ${title}`)
  }

  const now = Date.now()
  const rows: ActivityRow[] = []
  for (const [customerId, list] of events) {
    const c = byId.get(customerId)!
    list.sort((a, b) => a.at.localeCompare(b.at))
    const talepler = (Array.isArray(c.talepler) ? c.talepler : []) as Array<Partial<TalepItem> & { takasTeklifId?: string }>
    const active = talepler.filter((t) => t.durum !== 'Pasif')
    const offersOf = allOffers.filter((o) => o.customerId === customerId)
    const next = tasks
      .filter((t) => t.customerId === customerId && openTask(t.data) && mine(t.data, userId) && t.data.dueDate)
      .sort((a, b) => Date.parse(a.data.dueDate!) - Date.parse(b.data.dueDate!))[0]
    const tags: ActivityTag[] = []
    if (created.has(customerId)) tags.push('YENI')
    if (active.length) tags.push('ARIYOR')
    if (talepler.some((t) => t.takasTeklifId)) tags.push('TAKAS')
    if (offersOf.length) tags.push('SUNDU')
    if (next) tags.push('HATIRLATMA')
    rows.push({
      customer: { id: c.id, adSoyad: c.adSoyad, telefon: c.telefon, kaynak: c.kaynak },
      events: list,
      tags,
      arayisi: active.map((t) => talepSummary(t) || 'Kriter girilmemiş'),
      sundugu: offersOf.map((o) => `${o.title}${o.price ? ` · ${price(o.price, o.currency)}` : ''}`),
      sonraki: next ? { title: next.data.title || 'Görev', dueDate: next.data.dueDate!, overdue: Date.parse(next.data.dueDate!) < now } : null,
      lastAt: list[list.length - 1].at,
    })
  }
  rows.sort((a, b) => b.lastAt.localeCompare(a.lastAt))

  const overdue = tasks.filter((t) => openTask(t.data) && mine(t.data, userId) && t.data.dueDate && Date.parse(t.data.dueDate) < now).length
  const count = (tag: ActivityTag) => rows.filter((r) => r.tags.includes(tag)).length
  return {
    user: { id: user.id, name: [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email },
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    label,
    rows,
    importedCount: imported.length,
    generatedAt: new Date(now).toISOString(),
    summary: {
      KISI: rows.length,
      YENI: count('YENI'),
      ARIYOR: count('ARIYOR'),
      TAKAS: count('TAKAS'),
      SUNDU: count('SUNDU'),
      HATIRLATMA: count('HATIRLATMA'),
      GORUSME: rows.filter((r) => r.events.some((e) => e.kind === 'NOTE' || e.kind === 'MEETING')).length,
      GECIKEN: overdue,
    },
  }
}
