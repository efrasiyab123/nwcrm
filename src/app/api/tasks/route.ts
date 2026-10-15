import { currentAccess, allRecords } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { userOfficeWhere } from '@/lib/office-scope'
import { createTask, listTasks } from '@/lib/task-store'
import type { ChecklistItem, TaskComment, TaskLabel } from '@/lib/task-store'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

export async function GET(req: NextRequest) {
  if (!await getCurrentUserId(req)) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 })
    // Managers see their own office's tasks; headquarters administrators see all offices.
    const officeUserIds = new Set((await prisma.user.findMany({ where: userOfficeWhere(actor), select: { id: true } })).map((u) => u.id))
    const tasks = (await listTasks()).filter(t => (allRecords(actor.role) && (actor.networkAdmin || officeUserIds.has(t.createdByUserId))) || t.createdByUserId === actor.id || t.assigneeUserIds?.includes(actor.id) || t.assigneeUserId === actor.id)
    const userIds = Array.from(
      new Set(tasks.flatMap((t) => [...(t.assigneeUserIds || []), t.assigneeUserId, t.createdByUserId]).filter(Boolean) as string[]),
    )
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, firstName: true, lastName: true, email: true },
    })
    const userMap = new Map(users.map((u) => [u.id, [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email]))

    return NextResponse.json(
      tasks.map((t) => ({
        ...t,
        assigneeName: t.assigneeUserId ? userMap.get(t.assigneeUserId) || '' : '',
        assigneeNames: (t.assigneeUserIds || []).map((id) => userMap.get(id) || '').filter(Boolean),
        createdByName: userMap.get(t.createdByUserId) || '',
      })),
    )
  } catch (error) {
    console.error('Tasks GET error:', error)
    return NextResponse.json({ error: 'Gorevler alinamadi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const userId = await getCurrentUserId(req)
    if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = (await req.json().catch(() => ({}))) as {
      customerId?: string
      propertyId?: string
      meetingId?: string
      boardId?: string
      title?: string
      description?: string
      taskType?: string
      assigneeUserId?: string
      assigneeUserIds?: string[]
      attachments?: Array<{ name?: string; url?: string }>
      labels?: TaskLabel[]
      checklist?: ChecklistItem[]
      comments?: TaskComment[]
      dueDate?: string
      location?: string
    }
    const title = String(body.title || '').trim()
    const taskType = String(body.taskType || '').trim()
    if (!title || !taskType) {
      return NextResponse.json({ error: 'Baslik ve gorev tipi gerekli' }, { status: 400 })
    }
    if (body.dueDate && !Number.isFinite(Date.parse(body.dueDate))) return NextResponse.json({ error: 'Geçersiz tarih' }, { status: 400 })
    const normalizedAssignees = Array.isArray(body.assigneeUserIds)
      ? body.assigneeUserIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : body.assigneeUserId
        ? [body.assigneeUserId]
        : []
    const normalizedAttachments = Array.isArray(body.attachments)
      ? body.attachments
          .filter((a) => a && typeof a.url === 'string')
          .map((a) => ({ name: String(a.name || 'Dosya'), url: String(a.url) }))
      : []
    const labels = Array.isArray(body.labels)
      ? body.labels
          .filter((l) => l && typeof l.name === 'string' && typeof l.color === 'string')
          .map((l) => ({ name: l.name.trim(), color: l.color.trim() }))
      : []
    const checklist = Array.isArray(body.checklist)
      ? body.checklist
          .filter((c) => c && typeof c.id === 'string' && typeof c.text === 'string')
          .map((c) => ({ id: c.id, text: c.text, done: !!c.done }))
      : []
    const comments = Array.isArray(body.comments)
      ? body.comments
          .filter((c) => c && typeof c.id === 'string' && typeof c.userId === 'string' && typeof c.text === 'string')
          .map((c) => ({ id: c.id, userId: c.userId, text: c.text, createdAt: c.createdAt || new Date().toISOString() }))
      : []

    const created = await createTask({
      customerId: body.customerId,
      propertyId: body.propertyId,
      meetingId: body.meetingId,
      boardId: body.boardId || 'default-board',
      title,
      description: body.description,
      taskType,
      assigneeUserId: body.assigneeUserId,
      assigneeUserIds: normalizedAssignees,
      attachments: normalizedAttachments,
      labels,
      checklist,
      comments,
      dueDate: typeof body.dueDate === 'string' && body.dueDate ? body.dueDate : undefined,
      location: typeof body.location === 'string' ? body.location : undefined,
      createdByUserId: userId,
    })
    return NextResponse.json(created)
  } catch (error) {
    console.error('Tasks POST error:', error)
    return NextResponse.json({ error: 'Gorev olusturulamadi' }, { status: 500 })
  }
}
