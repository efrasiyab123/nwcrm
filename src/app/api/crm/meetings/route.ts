import { createTask, inTaskTransaction } from '@/lib/task-store'
import { currentAccess, allRecords } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { validateMeeting } from '@/lib/crm-meetings'

export async function GET(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  if (!token) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const customerId = req.nextUrl.searchParams.get('customerId') || undefined
  const propertyId = req.nextUrl.searchParams.get('propertyId') || undefined
  if (!customerId && !propertyId) return NextResponse.json({ error: 'Müşteri veya mülk seçin' }, { status: 400 })
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    // A listing is shared network-wide, but its showings to other offices' customers are not.
    const meetings = await prisma.crmMeeting.findMany({
      where: { customerId, customer: customerOfficeWhere(member), ...(propertyId ? { properties: { some: { propertyId } } } : {}) },
      include: {
        customer: { select: { id: true, adSoyad: true } },
        actor: { select: { firstName: true, lastName: true, email: true } },
        properties: { include: { property: { select: { id: true, title: true } } } },
      },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    })
    return NextResponse.json(meetings)
  } catch (error) {
    console.error('Meetings GET', error)
    return NextResponse.json({ error: 'Görüşmeler yüklenemedi. Veritabanı bağlantısını ve güncellemelerini kontrol edin.' }, { status: 500 })
  }
}
export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const actorId = token?.id || token?.sub
  if (typeof actorId !== 'string') return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  let input
  try {
    input = validateMeeting(await req.json())
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz bilgi' }, { status: 400 })
  }
  try {
    const [customer, actor, count] = await Promise.all([
      prisma.customer.findUnique({ where: { id: input.customerId }, select: { id: true } }),
      prisma.user.findFirst({ where: { id: actorId, isActive: true }, select: { id: true } }),
      prisma.property.count({ where: { id: { in: input.properties.map((p) => p.propertyId) }, deletedAt: null } }),
    ])
    if (!actor) return NextResponse.json({ error: 'Aktif kullanıcı gerekli' }, { status: 403 })
    if (!customer || count !== input.properties.length)
      return NextResponse.json({ error: 'Müşteri veya mülklerden biri artık mevcut değil.' }, { status: 400 })
    const member = await currentAccess(req)
    const assigneeId = input.followup?.assigneeId || actorId
    if (input.followup && (!member || (!allRecords(member.role) && assigneeId !== actorId) || !await prisma.user.count({ where: { id: assigneeId, isActive: true } }))) return NextResponse.json({ error: 'Takip sorumlusu için yetkiniz yok.' }, { status: 403 })
    const result = await prisma.$transaction(async tx => {
    const meeting = await tx.crmMeeting.create({
      data: {
        customerId: input.customerId,
        actorId,
        kind: input.kind,
        occurredAt: new Date(input.occurredAt),
        notes: input.notes,
        properties: { create: input.properties },
      },
    })
    if (input.followup) await inTaskTransaction(tx, () => createTask({ title: input.followup!.title, taskType: 'Müşteri takibi', dueDate: input.followup!.dueDate, assigneeUserIds: [assigneeId], createdByUserId: actorId, customerId: input.customerId, meetingId: meeting.id, automationKey: `meeting:${meeting.id}`, propertyId: input.properties.find(p => ['INTERESTED','UNDECIDED','OFFER'].includes(p.outcome))?.propertyId }))
    return meeting
    })
    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    console.error('Meetings POST', error)
    return NextResponse.json({ error: 'Görüşme kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
