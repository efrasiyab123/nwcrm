import { Prisma } from '@prisma/client'
import { prisma } from './db'
import { createTask, listTasks } from './task-store'
import { runSmartMatch } from './smart-match/engine'
export type WorkflowSettings = {
  enabled: boolean
  followupHours: number
  leadHours: number
  escalateHours: number
  autoAssign: boolean
  advisorIds: string[]
}
export const defaultWorkflowSettings: WorkflowSettings = {
  enabled: false,
  followupHours: 24,
  leadHours: 1,
  escalateHours: 24,
  autoAssign: false,
  advisorIds: [],
}
export async function workflowSettings(): Promise<WorkflowSettings> {
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: 'workflows' } })
  return { ...defaultWorkflowSettings, ...((row?.data as object) || {}) }
}
export async function runCrmAutomation() {
  const settings = await workflowSettings()
  if (!settings.enabled) return { enabled: false, created: 0 }
  const now = new Date(),
    cutoff = new Date(Date.now() - 7 * 86400000)
  const [members, meetings, customers, tasks] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true }, select: { id: true, role: true } }),
    prisma.crmMeeting.findMany({
      where: { createdAt: { gte: cutoff }, occurredAt: { lte: now }, kind: { in: ['VISIT', 'MEETING'] } },
      include: { customer: { select: { adSoyad: true, advisorId: true } }, properties: true },
    }),
    prisma.customer.findMany({
      where: { createdAt: { gte: cutoff }, advisorId: { not: null } },
      select: { id: true, adSoyad: true, advisorId: true, createdAt: true },
    }),
    listTasks(),
  ])
  const active = new Set(members.map((m) => m.id)),
    keys = new Set(tasks.map((t) => t.automationKey))
  let created = 0
  const add = async (input: Parameters<typeof createTask>[0]) => {
    if (keys.has(input.automationKey)) return
    try {
      await createTask(input)
      created++
      keys.add(input.automationKey)
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e
    }
  }
  for (const m of meetings) {
    const advisor = m.customer.advisorId && active.has(m.customer.advisorId) ? m.customer.advisorId : m.actorId
    if (!active.has(advisor) || !m.properties.some((p) => ['INTERESTED', 'UNDECIDED', 'OFFER'].includes(p.outcome))) continue
    await add({
      title: `${m.customer.adSoyad} — görüşme sonrası takip`,
      taskType: 'Müşteri takibi',
      customerId: m.customerId,
      meetingId: m.id,
      propertyId: m.properties.find(p => ['INTERESTED', 'UNDECIDED', 'OFFER'].includes(p.outcome))?.propertyId,
      automationKey: `meeting:${m.id}`,
      assigneeUserIds: [advisor],
      createdByUserId: m.actorId,
      dueDate: new Date(m.occurredAt.getTime() + settings.followupHours * 3600000).toISOString(),
    })
  }
  for (const c of customers) {
    if (!c.advisorId || !active.has(c.advisorId)) continue
    if (await prisma.crmMeeting.count({ where: { customerId: c.id } })) continue
    await add({
      title: `${c.adSoyad} — ilk iletişim`,
      taskType: 'İlk iletişim',
      customerId: c.id,
      automationKey: `lead:${c.id}`,
      assigneeUserIds: [c.advisorId],
      createdByUserId: c.advisorId,
      dueDate: new Date(c.createdAt.getTime() + settings.leadHours * 3600000).toISOString(),
    })
  }
  const admins = members.filter((m) => ['admin', 'manager', 'broker'].includes(m.role.toLowerCase())).map((m) => m.id)
  const preferences = await prisma.crmCustomerPreference.findMany()
  for (const preference of preferences) {
    const documents = (preference.data as { documents?: { name: string; version: string; expiresAt?: string }[] }).documents || []
    const expiring = documents.filter(
      (d) => d.expiresAt && Number.isFinite(Date.parse(d.expiresAt)) && Date.parse(d.expiresAt) <= now.getTime() + 7 * 86400000,
    )
    if (!expiring.length) continue
    const customer = await prisma.customer.findUnique({ where: { id: preference.customerId }, select: { adSoyad: true, advisorId: true } })
    if (!customer) continue
    const assignees = customer.advisorId && active.has(customer.advisorId) ? [customer.advisorId] : admins
    if (!assignees.length) continue
    for (const document of expiring)
      await add({
        title: `${customer.adSoyad} — ${document.name} belge yenileme`,
        taskType: 'Belge yenileme',
        customerId: preference.customerId,
        automationKey: `document:${preference.customerId}:${document.name}:${document.version}:${document.expiresAt}`,
        assigneeUserIds: assignees,
        createdByUserId: assignees[0],
        dueDate: new Date(document.expiresAt!).toISOString(),
      })
  }
  for (const t of tasks) {
    if (
      !admins.length ||
      ['DONE', 'ARCHIVED'].includes(t.status) ||
      t.automationKey?.startsWith('escalate:') ||
      !t.dueDate ||
      Date.parse(t.dueDate) + settings.escalateHours * 3600000 > now.getTime()
    )
      continue
    await add({
      title: `Geciken iş kontrolü: ${t.title}`,
      taskType: 'Yönetici kontrolü',
      customerId: t.customerId,
      propertyId: t.propertyId,
      automationKey: `escalate:${t.id}:${t.dueDate}`,
      assigneeUserIds: admins,
      createdByUserId: admins[0],
      dueDate: now.toISOString(),
    })
  }
  // Each worker cycle can run safely; expensive matching is limited to once/hour.
  const marker = await prisma.crmAccessPolicy.findUnique({ where: { id: 'match-refresh' } })
  if (!marker || now.getTime() - marker.updatedAt.getTime() > 3600000) {
    await runSmartMatch()
    await prisma.crmAccessPolicy.upsert({ where: { id: 'match-refresh' }, create: { id: 'match-refresh', data: {} }, update: { data: {} } })
  }
  return { enabled: true, created }
}
