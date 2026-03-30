import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

export type TaskStatus = 'NEW' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED'
export type TaskLabel = { name: string; color: string }
export type ChecklistItem = { id: string; text: string; done: boolean }
export type TaskComment = { id: string; userId: string; text: string; createdAt: string }

export type StoredTask = {
  id: string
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
  dueDate?: string
  location?: string
  createdByUserId: string
  createdAt: string
  updatedAt: string
}

const STORE_DIR = path.join(process.cwd(), '.analytics')
const STORE_FILE = path.join(STORE_DIR, 'tasks.json')

async function ensureStore() {
  await mkdir(STORE_DIR, { recursive: true })
  try {
    await readFile(STORE_FILE, 'utf-8')
  } catch {
    await writeFile(STORE_FILE, '[]', 'utf-8')
  }
}

async function readTasks(): Promise<StoredTask[]> {
  await ensureStore()
  try {
    const raw = await readFile(STORE_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as StoredTask[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeTasks(tasks: StoredTask[]) {
  await ensureStore()
  await writeFile(STORE_FILE, JSON.stringify(tasks), 'utf-8')
}

export async function listTasks() {
  const tasks = await readTasks()
  return tasks
    .map((t) => ({
      ...t,
      boardId: t.boardId || 'default-board',
      assigneeUserIds: Array.isArray(t.assigneeUserIds)
        ? t.assigneeUserIds
        : t.assigneeUserId
          ? [t.assigneeUserId]
          : [],
      attachments: Array.isArray(t.attachments) ? t.attachments : [],
      labels: Array.isArray(t.labels) ? t.labels : [],
      checklist: Array.isArray(t.checklist) ? t.checklist : [],
      comments: Array.isArray(t.comments) ? t.comments : [],
    }))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

export async function createTask(input: {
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
  dueDate?: string
  location?: string
  createdByUserId: string
}) {
  const tasks = await readTasks()
  const now = new Date().toISOString()
  const task: StoredTask = {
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
    location: input.location,
    createdByUserId: input.createdByUserId,
    createdAt: now,
    updatedAt: now,
  }
  tasks.push(task)
  await writeTasks(tasks.slice(-10000))
  return task
}

export async function updateTask(
  id: string,
  input: Partial<
    Pick<
      StoredTask,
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
  const tasks = await readTasks()
  const idx = tasks.findIndex((t) => t.id === id)
  if (idx < 0) return null
  tasks[idx] = {
    ...tasks[idx],
    ...input,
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
  if (tasks[idx].checklist?.length) {
    const allDone = tasks[idx].checklist.every((c) => c.done)
    if (allDone && tasks[idx].status !== 'DONE' && tasks[idx].status !== 'ARCHIVED') {
      tasks[idx].status = 'DONE'
    }
  }
  await writeTasks(tasks)
  return tasks[idx]
}
