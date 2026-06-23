import { prisma } from '@/lib/db'
import { getSmartMatchDelegate } from '@/lib/smart-match/delegate'
import { listTasks, type StoredTask } from '@/lib/task-store'

export type FinanceSummary = {
  todayTahsilat: number
  todayOdeme: number
  buAyNet: number
  kasaBalance: number
  bankaBalance: number
}

export type AttentionItem = {
  key: string
  label: string
  value: number
  hint?: string
  href: string
  icon: string
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'secondary'
}

export type UpcomingItem = {
  id: string
  kind: string
  title: string
  subtitle?: string
  date: string
  href: string
  isOverdue?: boolean
}

const TAPU_IN_PROGRESS = ['DRAFT', 'DOCS_PENDING', 'APPOINTMENT_SET', 'UNDER_REVIEW', 'READY_FOR_TRANSFER']
const INSPECTION_OPEN = ['REQUESTED', 'ASSIGNED', 'IN_PROGRESS', 'NEEDS_INFO'] as const

function startOfDay(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function addDays(d: Date, days: number) {
  const next = new Date(d)
  next.setDate(next.getDate() + days)
  return next
}

function taskDueDate(task: StoredTask): Date | null {
  if (!task.dueDate) return null
  const parsed = new Date(task.dueDate)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export async function getFinanceSummary(): Promise<FinanceSummary> {
  const now = new Date()
  const todayStart = startOfDay(now)
  const todayEnd = addDays(todayStart, 1)
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const approvedStatuses = ['APPROVED', 'POSTED']

  const [todayTahsilat, todayOdeme, monthTahsilat, monthOdeme, accounts, transactions] = await Promise.all([
    prisma.cashTransaction.aggregate({
      where: { status: { in: approvedStatuses }, transactionType: 'GELIR', transactionDate: { gte: todayStart, lt: todayEnd } },
      _sum: { netAmount: true },
    }),
    prisma.cashTransaction.aggregate({
      where: { status: { in: approvedStatuses }, transactionType: 'GIDER', transactionDate: { gte: todayStart, lt: todayEnd } },
      _sum: { netAmount: true },
    }),
    prisma.cashTransaction.aggregate({
      where: { status: { in: approvedStatuses }, transactionType: 'GELIR', transactionDate: { gte: monthStart, lt: monthEnd } },
      _sum: { netAmount: true },
    }),
    prisma.cashTransaction.aggregate({
      where: { status: { in: approvedStatuses }, transactionType: 'GIDER', transactionDate: { gte: monthStart, lt: monthEnd } },
      _sum: { netAmount: true },
    }),
    prisma.account.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } }),
    prisma.cashTransaction.findMany({
      where: { status: { in: approvedStatuses } },
      select: { accountId: true, targetAccountId: true, transactionType: true, netAmount: true },
    }),
  ])

  const toNum = (v: unknown) => (v != null ? Number(v) : 0)
  const monthT = toNum(monthTahsilat._sum?.netAmount)
  const monthO = toNum(monthOdeme._sum?.netAmount)

  let kasaBalance = 0
  let bankaBalance = 0
  for (const acc of accounts) {
    let balance = Number(acc.openingBalance)
    for (const t of transactions) {
      const net = Number(t.netAmount)
      if (t.transactionType === 'GELIR' && t.accountId === acc.id) balance += net
      if (t.transactionType === 'GIDER' && t.accountId === acc.id) balance -= net
      if (t.transactionType === 'DEVIR' && t.accountId === acc.id) balance += net
      if (t.transactionType === 'VIRMAN') {
        if (t.accountId === acc.id) balance -= net
        if (t.targetAccountId === acc.id) balance += net
      }
    }
    if (acc.type === 'KASA') kasaBalance += balance
    if (acc.type === 'BANKA') bankaBalance += balance
  }

  return {
    todayTahsilat: toNum(todayTahsilat._sum?.netAmount),
    todayOdeme: toNum(todayOdeme._sum?.netAmount),
    buAyNet: monthT - monthO,
    kasaBalance,
    bankaBalance,
  }
}

export async function getAttentionItems(): Promise<AttentionItem[]> {
  const now = new Date()
  const weekAhead = addDays(now, 7)
  const weekAgo = addDays(now, -7)

  const tasks = await listTasks()
  const openTasks = tasks.filter((t) => t.status === 'NEW' || t.status === 'IN_PROGRESS')
  const overdueTasks = openTasks.filter((t) => {
    const due = taskDueDate(t)
    return due ? due < startOfDay(now) : false
  })

  const [
    tapuDevam,
    tapuRandevu,
    afterSalesOpen,
    inspectionsOpen,
    draftCash,
    newCustomersWeek,
    activeProperties,
    passiveProperties,
    smartMatchSuggested,
  ] = await Promise.all([
    prisma.tapuTransaction.count({ where: { status: { in: TAPU_IN_PROGRESS } } }),
    prisma.tapuTransaction.count({
      where: {
        status: { in: TAPU_IN_PROGRESS },
        randevuTarihi: { gte: now, lte: weekAhead },
      },
    }),
    prisma.afterSalesSupport.count({ where: { status: 'Açık' } }),
    prisma.fieldInspection.count({ where: { status: { in: [...INSPECTION_OPEN] } } }),
    prisma.cashTransaction.count({ where: { status: 'DRAFT' } }),
    prisma.customer.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.property.count({ where: { deletedAt: null, status: 'Active' } }),
    prisma.property.count({ where: { deletedAt: null, status: 'Passive' } }),
    getSmartMatchSuggestedCount(),
  ])

  const items: AttentionItem[] = [
    {
      key: 'tasks-open',
      label: 'Açık görevler',
      value: openTasks.length,
      hint: overdueTasks.length > 0 ? `${overdueTasks.length} gecikmiş` : undefined,
      href: '/panel/gorevler',
      icon: 'solar:clipboard-list-broken',
      variant: overdueTasks.length > 0 ? 'warning' : 'primary',
    },
    {
      key: 'tapu',
      label: 'Tapu işlemleri',
      value: tapuDevam,
      hint: tapuRandevu > 0 ? `${tapuRandevu} randevu (7 gün)` : undefined,
      href: '/panel/tapu/alis-satis',
      icon: 'solar:document-text-broken',
      variant: 'info',
    },
    {
      key: 'after-sales',
      label: 'Satış destek',
      value: afterSalesOpen,
      href: '/panel/crm/satis-destek',
      icon: 'solar:headphones-round-sound-broken',
      variant: afterSalesOpen > 0 ? 'danger' : 'secondary',
    },
    {
      key: 'inspection',
      label: 'Saha kontrol',
      value: inspectionsOpen,
      href: '/panel/saha/kontrol',
      icon: 'solar:map-point-wave-broken',
      variant: inspectionsOpen > 0 ? 'warning' : 'secondary',
    },
    {
      key: 'draft-cash',
      label: 'Taslak kasa',
      value: draftCash,
      href: '/panel/finans/kasa',
      icon: 'solar:wallet-money-broken',
      variant: draftCash > 0 ? 'warning' : 'secondary',
    },
    {
      key: 'customers-week',
      label: 'Yeni müşteri (7 gün)',
      value: newCustomersWeek,
      href: '/customers/list-view',
      icon: 'solar:user-plus-broken',
      variant: 'success',
    },
    {
      key: 'properties-active',
      label: 'Aktif ilan',
      value: activeProperties,
      hint: passiveProperties > 0 ? `${passiveProperties} pasif` : undefined,
      href: '/property/grid',
      icon: 'solar:home-2-broken',
      variant: 'primary',
    },
    {
      key: 'smart-match',
      label: 'Akıllı eşleşme',
      value: smartMatchSuggested,
      href: '/panel/crm/akilli-eslesme',
      icon: 'solar:magic-stick-3-broken',
      variant: smartMatchSuggested > 0 ? 'success' : 'secondary',
    },
  ]

  return items.filter((item) => item.value > 0 || ['tasks-open', 'tapu', 'properties-active'].includes(item.key))
}

async function getSmartMatchSuggestedCount(): Promise<number> {
  try {
    const smartMatch = getSmartMatchDelegate()
    return await smartMatch.findMany({
      where: { status: 'SUGGESTED', score: { gte: 50 } },
      take: 200,
    }).then((rows) => rows.length)
  } catch {
    return 0
  }
}

export async function getUpcomingItems(): Promise<UpcomingItem[]> {
  const now = new Date()
  const horizon = addDays(now, 14)
  const items: UpcomingItem[] = []

  const tasks = await listTasks()
  for (const task of tasks) {
    if (task.status !== 'NEW' && task.status !== 'IN_PROGRESS') continue
    const due = taskDueDate(task)
    if (!due) continue
    if (due > horizon) continue
    items.push({
      id: `task-${task.id}`,
      kind: 'Görev',
      title: task.title,
      subtitle: task.location || task.taskType,
      date: due.toISOString(),
      href: '/panel/gorevler',
      isOverdue: due < startOfDay(now),
    })
  }

  const tapuAppointments = await prisma.tapuTransaction.findMany({
    where: {
      status: { in: TAPU_IN_PROGRESS },
      randevuTarihi: { gte: addDays(now, -1), lte: horizon },
    },
    include: { property: { select: { title: true } } },
    orderBy: { randevuTarihi: 'asc' },
    take: 8,
  })

  for (const tx of tapuAppointments) {
    if (!tx.randevuTarihi) continue
    items.push({
      id: `tapu-${tx.id}`,
      kind: 'Tapu randevusu',
      title: tx.property?.title || 'Tapu işlemi',
      subtitle: tx.tapuIlce ? `${tx.tapuIl || ''} ${tx.tapuIlce}`.trim() : tx.status,
      date: tx.randevuTarihi.toISOString(),
      href: '/panel/tapu/alis-satis',
      isOverdue: tx.randevuTarihi < now,
    })
  }

  try {
    const smartMatch = getSmartMatchDelegate()
    const reminders = await smartMatch.findMany({
      where: {
        reminderAt: { gte: addDays(now, -1), lte: horizon },
        status: { in: ['SUGGESTED', 'ASSIGNED'] },
      },
      include: {
        customer: { select: { adSoyad: true } },
        property: { select: { title: true } },
      },
      orderBy: { reminderAt: 'asc' },
      take: 5,
    })
    for (const match of reminders) {
      if (!match.reminderAt) continue
      items.push({
        id: `match-${match.id}`,
        kind: 'Eşleşme hatırlatma',
        title: `${match.customer?.adSoyad || 'Müşteri'} ↔ ${match.property?.title || 'İlan'}`,
        subtitle: `Skor: ${match.score}`,
        date: match.reminderAt.toISOString(),
        href: '/panel/crm/akilli-eslesme',
        isOverdue: match.reminderAt < now,
      })
    }
  } catch {
    // smart match not ready
  }

  const openTickets = await prisma.afterSalesSupport.findMany({
    where: { status: 'Açık' },
    include: { customer: { select: { adSoyad: true } } },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    take: 5,
  })
  for (const ticket of openTickets) {
    items.push({
      id: `support-${ticket.id}`,
      kind: 'Satış destek',
      title: ticket.complaintTitle,
      subtitle: ticket.customer?.adSoyad || undefined,
      date: ticket.createdAt.toISOString(),
      href: '/panel/crm/satis-destek',
    })
  }

  return items
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 12)
}
