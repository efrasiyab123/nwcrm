import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { createTask } from '@/lib/task-store'
import { REMINDER_TASK_TYPES } from '@/lib/customer-quick-actions'

// Creates a task linked to the customer and assigned to the current user, so the
// existing reminder centre and push notifications pick it up. Scope: src/proxy.ts.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await crmCurrentMember(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => null)) as { title?: unknown; dueDate?: unknown; note?: unknown; taskType?: unknown } | null
    const title = typeof body?.title === 'string' ? body.title.trim() : ''
    if (!title || title.length > 200) return NextResponse.json({ error: 'Ne yapılacağını yazın (en fazla 200 karakter).' }, { status: 400 })
    const dueDate = typeof body?.dueDate === 'string' ? body.dueDate : ''
    const due = Date.parse(dueDate)
    // The browser sends an ISO instant; a date without a time is not a reminder.
    if (!dueDate.includes('T') || !Number.isFinite(due)) return NextResponse.json({ error: 'Tarih ve saat seçin.' }, { status: 400 })
    const taskType = REMINDER_TASK_TYPES.find((t) => t === body?.taskType) || 'Musteri Aramasi'
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 4000) : ''
    const customer = await prisma.customer.findUnique({ where: { id }, select: { adSoyad: true } })
    if (!customer) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    const task = await createTask({
      customerId: id,
      title: `${customer.adSoyad}: ${title}`,
      description: note,
      taskType,
      assigneeUserIds: [member.id],
      dueDate: new Date(due).toISOString(),
      createdByUserId: member.id,
    })
    return NextResponse.json({ task }, { status: 201 })
  } catch (e) {
    console.error('Customer reminder POST', e)
    return NextResponse.json({ error: 'Hatırlatma kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
