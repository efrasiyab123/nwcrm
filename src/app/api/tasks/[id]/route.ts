import { currentAccess, allRecords } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { updateTask, listTasks } from '@/lib/task-store'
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
    const actor = await currentAccess(req)
    const previous = (await listTasks()).find(t => t.id === id)
    if (!actor || !previous || (!allRecords(actor.role) && previous.createdByUserId !== actor.id && !previous.assigneeUserIds?.includes(actor.id) && previous.assigneeUserId !== actor.id)) return NextResponse.json({ error: 'Görev erişimi yok' }, { status: 403 })
    const body = (await req.json().catch(() => ({}))) as {
      customerId?: string
      propertyId?: string
      meetingId?: string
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
    if (body.status !== undefined && !['NEW', 'IN_PROGRESS', 'DONE', 'ARCHIVED'].includes(body.status)) return NextResponse.json({ error: 'Geçersiz görev durumu' }, { status: 400 })
    if (body.title !== undefined && (typeof body.title !== 'string' || !body.title.trim())) return NextResponse.json({ error: 'Başlık boş olamaz' }, { status: 400 })
    if (body.dueDate && !Number.isFinite(Date.parse(body.dueDate))) return NextResponse.json({ error: 'Geçersiz tarih' }, { status: 400 })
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
          .map((c) => previous.comments?.find(saved => saved.id === c.id) || ({ id: c.id, userId: actor.id, text: c.text.slice(0, 10000), createdAt: new Date().toISOString() }))
      : undefined

    const updated = await updateTask(id, {
      customerId: body.customerId,
      propertyId: body.propertyId,
      meetingId: body.meetingId,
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
