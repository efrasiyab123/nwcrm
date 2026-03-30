import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { updateTask } from '@/lib/task-store'
import type { ChecklistItem, TaskComment, TaskLabel, TaskStatus } from '@/lib/task-store'

async function requireAuth(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const userId = await requireAuth(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as {
      boardId?: string
      title?: string
      description?: string
      taskType?: string
      status?: TaskStatus
      assigneeUserId?: string
      assigneeUserIds?: string[]
      attachments?: Array<{ name?: string; url?: string }>
      labels?: TaskLabel[]
      checklist?: ChecklistItem[]
      comments?: TaskComment[]
      dueDate?: string
      location?: string
    }
    const normalizedAssignees = Array.isArray(body.assigneeUserIds)
      ? body.assigneeUserIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : undefined
    const normalizedAttachments = Array.isArray(body.attachments)
      ? body.attachments
          .filter((a) => a && typeof a.url === 'string')
          .map((a) => ({ name: String(a.name || 'Dosya'), url: String(a.url) }))
      : undefined
    const labels = Array.isArray(body.labels)
      ? body.labels
          .filter((l) => l && typeof l.name === 'string' && typeof l.color === 'string')
          .map((l) => ({ name: l.name.trim(), color: l.color.trim() }))
      : undefined
    const checklist = Array.isArray(body.checklist)
      ? body.checklist
          .filter((c) => c && typeof c.id === 'string' && typeof c.text === 'string')
          .map((c) => ({ id: c.id, text: c.text, done: !!c.done }))
      : undefined
    const comments = Array.isArray(body.comments)
      ? body.comments
          .filter((c) => c && typeof c.id === 'string' && typeof c.userId === 'string' && typeof c.text === 'string')
          .map((c) => ({ id: c.id, userId: c.userId, text: c.text, createdAt: c.createdAt || new Date().toISOString() }))
      : undefined

    const updated = await updateTask(id, {
      boardId: body.boardId,
      title: body.title,
      description: body.description,
      taskType: body.taskType,
      status: body.status,
      assigneeUserId: body.assigneeUserId,
      assigneeUserIds: normalizedAssignees,
      attachments: normalizedAttachments,
      labels,
      checklist,
      comments,
      dueDate: typeof body.dueDate === 'string' ? body.dueDate : undefined,
      location: typeof body.location === 'string' ? body.location : undefined,
    })
    if (!updated) return NextResponse.json({ error: 'Gorev bulunamadi' }, { status: 404 })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Task PATCH error:', error)
    return NextResponse.json({ error: 'Gorev guncellenemedi' }, { status: 500 })
  }
}
