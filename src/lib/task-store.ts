import { AsyncLocalStorage } from 'node:async_hooks'
import { Prisma } from '@prisma/client'
import { prisma } from './db'

export type TaskStatus = 'NEW' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED'
export type TaskLabel = { name: string; color: string }
export type ChecklistItem = { id: string; text: string; done: boolean }
export type TaskComment = { id: string; userId: string; text: string; createdAt: string }

export type StoredTask = {
  id: string
  history?: Array<{ at: string; action: string; previousDate?: string; nextDate?: string; status?: TaskStatus }>
  completedAt?: string
  customerId?: string
  propertyId?: string
  meetingId?: string
  automationKey?: string
  boardId?: string
  title: string
  description?: string
  taskType: string
  status: TaskStatus
  assigneeUserId?: string
  assigneeUserIds?: string[]
  attachments?: Array<{ name: string; url: string }>
  labels?: TaskLabel[]
  checklist?: ChecklistItem[]
  comments?: TaskComment[]
  durationMinutes?: number
  dueDate?: string
  location?: string
  createdByUserId: string
  createdAt: string
  updatedAt: string
}

const context = new AsyncLocalStorage<Prisma.TransactionClient>()
async function readTasks(id?: string): Promise<StoredTask[]> {
  return (await (context.getStore() || prisma).crmTask.findMany({ where: id ? { id } : undefined })).map(row => row.data as unknown as StoredTask)
}
async function writeTasks(tasks: StoredTask[]) {
  const tx = context.getStore()
  if (!tx) throw new Error('Görev işlemi transaction gerektirir')
  for (const task of tasks) {
    const data = JSON.parse(JSON.stringify(task)) as Prisma.InputJsonValue
    await tx.crmTask.upsert({ where: { id: task.id }, create: { id: task.id, data, customerId: task.customerId || null, propertyId: task.propertyId || null, meetingId: task.meetingId || null, automationKey: task.automationKey || null }, update: { data, customerId: task.customerId || null, propertyId: task.propertyId || null, meetingId: task.meetingId || null } })
  }
}
export async function inTaskTransaction<T>(tx: Prisma.TransactionClient, operation: () => Promise<T>): Promise<T> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(823741)`
  return context.run(tx, operation)
}
async function withTaskLock<T>(operation: () => Promise<T>): Promise<T> {
  if (context.getStore()) return operation()
  return prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823741)`
    return context.run(tx, operation)
  }, { timeout: 30000 })
}

export async function listTasks() {
  const tasks = await readTasks()
  return tasks
    .map((t) => ({
      ...t,
      boardId: t.boardId || 'default-board',
      assigneeUserIds: Array.isArray(t.assigneeUserIds) ? t.assigneeUserIds : t.assigneeUserId ? [t.assigneeUserId] : [],
      attachments: Array.isArray(t.attachments) ? t.attachments : [],
      labels: Array.isArray(t.labels) ? t.labels : [],
      checklist: Array.isArray(t.checklist) ? t.checklist : [],
      comments: Array.isArray(t.comments) ? t.comments : [],
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

export async function createTask(input: {
  customerId?: string
  propertyId?: string
  meetingId?: string
  automationKey?: string
  boardId?: string
  title: string
  description?: string
  taskType: string
  assigneeUserId?: string
  assigneeUserIds?: string[]
  attachments?: Array<{ name: string; url: string }>
  labels?: TaskLabel[]
  checklist?: ChecklistItem[]
  comments?: TaskComment[]
  durationMinutes?: number
  dueDate?: string
  location?: string
  createdByUserId: string
}) {
  return withTaskLock(async () => {
    const now = new Date().toISOString()
    const task: StoredTask = {
      customerId: input.customerId,
      propertyId: input.propertyId,
      meetingId: input.meetingId,
      automationKey: input.automationKey,
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      boardId: input.boardId || 'default-board',
      title: input.title,
      description: input.description || '',
      taskType: input.taskType,
      status: 'NEW',
      assigneeUserId: input.assigneeUserId || undefined,
      assigneeUserIds: Array.isArray(input.assigneeUserIds)
        ? input.assigneeUserIds.filter(Boolean)
        : input.assigneeUserId
          ? [input.assigneeUserId]
          : [],
      attachments: Array.isArray(input.attachments) ? input.attachments : [],
      labels: Array.isArray(input.labels) ? input.labels : [],
      checklist: Array.isArray(input.checklist) ? input.checklist : [],
      comments: Array.isArray(input.comments) ? input.comments : [],
      dueDate: input.dueDate,
      durationMinutes: input.durationMinutes,
      location: input.location,
      createdByUserId: input.createdByUserId,
      createdAt: now,
      updatedAt: now,
    }
    await writeTasks([task])
    return task
  })
}

export async function updateTask(
  id: string,
  input: Partial<
    Pick<
      StoredTask,
      | 'customerId'
      | 'propertyId'
      | 'meetingId'
      | 'boardId'
      | 'title'
      | 'description'
      | 'taskType'
      | 'status'
      | 'assigneeUserId'
      | 'assigneeUserIds'
      | 'attachments'
      | 'labels'
      | 'checklist'
      | 'comments'
      | 'dueDate'
      | 'location'
    >
  >,
) {
  return withTaskLock(async () => {
    const tasks = await readTasks(id)
    const idx = tasks.findIndex((t) => t.id === id)
    if (idx < 0) return null
    const previous = tasks[idx]
    const patch = Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))
    const history = [...(previous.history || [])]
    const at = new Date().toISOString()
    if (input.dueDate !== undefined && input.dueDate !== previous.dueDate)
      history.push({ at, action: 'RESCHEDULED', previousDate: previous.dueDate, nextDate: input.dueDate })
    if (input.status && input.status !== previous.status) history.push({ at, action: 'STATUS_CHANGED', status: input.status })
    tasks[idx] = {
      ...tasks[idx],
      ...patch,
      history,
      completedAt: input.status === 'DONE' ? previous.completedAt || at : input.status ? undefined : previous.completedAt,
      assigneeUserIds: Array.isArray(input.assigneeUserIds)
        ? input.assigneeUserIds.filter(Boolean)
        : Array.isArray(tasks[idx].assigneeUserIds)
          ? tasks[idx].assigneeUserIds
          : tasks[idx].assigneeUserId
            ? [tasks[idx].assigneeUserId]
            : [],
      attachments: Array.isArray(input.attachments) ? input.attachments : tasks[idx].attachments || [],
      labels: Array.isArray(input.labels) ? input.labels : tasks[idx].labels || [],
      checklist: Array.isArray(input.checklist) ? input.checklist : tasks[idx].checklist || [],
      comments: Array.isArray(input.comments) ? input.comments : tasks[idx].comments || [],
      updatedAt: new Date().toISOString(),
    }
    if (!input.status && input.checklist && tasks[idx].checklist?.length) {
      const allDone = tasks[idx].checklist.every((c) => c.done)
      if (allDone && tasks[idx].status !== 'DONE' && tasks[idx].status !== 'ARCHIVED') {
        tasks[idx].status = 'DONE'
        tasks[idx].completedAt = at
        history.push({ at, action: 'STATUS_CHANGED', status: 'DONE' })
      }
    }
    await writeTasks([tasks[idx]])
    return tasks[idx]
  })
}
