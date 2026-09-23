import { NextRequest, NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { createTask } from '@/lib/task-store'
async function selection(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  return prisma.crmSharedSelection.findFirst({ where: { tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: { gt: new Date() }, revokedAt: null } })
}
export async function GET(_req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const row = await selection((await params).token)
  if (!row) return NextResponse.json({ error: 'Bağlantı geçersiz veya süresi dolmuş' }, { status: 404 })
  const properties = await prisma.property.findMany({ where: { id: { in: row.propertyIds }, deletedAt: null, status: { not: 'Sold' } }, select: { id: true, title: true, city: true, district: true, neighborhood: true, price: true, currency: true, rooms: true, sqftGross: true, mainimage: true, images: { select: { url: true }, take: 5 } } })
  return NextResponse.json({ properties, responses: row.responses, expiresAt: row.expiresAt }, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
}
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const token = (await params).token
  const row = await selection(token)
  if (!row) return NextResponse.json({ error: 'Bağlantı geçersiz veya süresi dolmuş' }, { status: 404 })
  const b = await req.json().catch(() => null)
  if (!b) return NextResponse.json({ error: 'Geçersiz yanıt' }, { status: 400 })
  if (!row.propertyIds.includes(b.propertyId) || !['LIKE','DISLIKE','APPOINTMENT'].includes(b.response) || typeof b.note !== 'string' || b.note.length > 1000) return NextResponse.json({ error: 'Geçersiz yanıt' }, { status: 400 })
  const accepted = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823744)`
    const current = await tx.crmSharedSelection.findUniqueOrThrow({ where: { id: row.id } })
    if (current.revokedAt || current.expiresAt <= new Date() || !await tx.property.count({ where: { id: b.propertyId, deletedAt: null, status: { not: 'Sold' } } })) return false
    await tx.crmSharedSelection.update({ where: { id: row.id }, data: { responses: { ...(current.responses as Prisma.JsonObject), [b.propertyId]: { response: b.response, note: b.note, at: new Date().toISOString() } } } })
    await tx.personnelActionLog.create({ data: { action: 'CUSTOMER_SELECTION_RESPONSE', entityType: 'CUSTOMER', entityId: row.customerId, payload: { propertyId: b.propertyId, response: b.response, note: b.note } } })
    return true
  })
  if (!accepted) return NextResponse.json({ error: 'Bağlantı veya mülk artık erişilebilir değil' }, { status: 404 })
  if (b.response === 'APPOINTMENT') {
    const key = `selection:${row.id}:${b.propertyId}`
    if (!await prisma.crmTask.findUnique({ where: { automationKey: key } })) {
      await createTask({ title: 'Müşteri seçkisinden randevu talebi', description: b.note, taskType: 'Randevu talebi', customerId: row.customerId, propertyId: b.propertyId, automationKey: key, assigneeUserIds: [row.createdById], dueDate: new Date(Date.now()+3600000).toISOString(), createdByUserId: row.createdById }).catch(e => { if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e })
    }
  }
  return NextResponse.json({ success: true })
}
