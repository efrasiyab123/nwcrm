import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { validateMeeting } from '@/lib/crm-meetings'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const actorId = token?.id || token?.sub
  if (typeof actorId !== 'string') return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  let input, version: Date
  try {
    const body = await req.json()
    input = validateMeeting(body)
    if (typeof body.updatedAt !== 'string' || !Number.isFinite(Date.parse(body.updatedAt))) throw new Error('Kayıt sürümü eksik. Görüşmeleri yenileyin.')
    version = new Date(body.updatedAt)
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz bilgi' }, { status: 400 }) }
  try {
    const { id } = await params
    const result = await prisma.$transaction(async tx => {
      if (!(await tx.user.findFirst({ where: { id: actorId, isActive: true } }))) return { status: 403, error: 'Aktif üye gerekli' }
      const existing = await tx.crmMeeting.findUnique({ where: { id }, include: { properties: true } })
      if (!existing) return { status: 404, error: 'Görüşme bulunamadı' }
      if (existing.customerId !== input.customerId) return { status: 400, error: 'Görüşmenin müşterisi değiştirilemez.' }
      const existingIds = existing.properties.map(p => p.propertyId)
      const count = await tx.property.count({ where: { id: { in: input.properties.map(p => p.propertyId) }, OR: [{ deletedAt: null }, { id: { in: existingIds } }] } })
      if (count !== input.properties.length) return { status: 400, error: 'Seçilen mülklerden biri artık mevcut değil.' }
      const updatedAt = new Date(Math.max(Date.now(), version.getTime() + 1))
      const update = await tx.crmMeeting.updateMany({ where: { id, updatedAt: version }, data: { kind: input.kind, notes: input.notes, occurredAt: new Date(input.occurredAt), updatedAt } })
      if (!update.count) return { status: 409, error: 'Bu görüşme başka biri tarafından güncellendi. Formu kapatıp listeyi yenileyin; değişikliklerinizi güncel kayda uygulayın.' }
      await tx.crmMeetingProperty.deleteMany({ where: { meetingId: id } })
      if (input.properties.length) await tx.crmMeetingProperty.createMany({ data: input.properties.map(p => ({ ...p, meetingId: id })) })
      await tx.personnelActionLog.create({ data: { userId: actorId, action: 'CRM_MEETING_UPDATED', entityType: 'CRM_MEETING', entityId: id,
        payload: { before: { kind: existing.kind, notes: existing.notes, occurredAt: existing.occurredAt.toISOString(), properties: existing.properties.map(p => ({ propertyId: p.propertyId, notes: p.notes, outcome: p.outcome })) }, after: input } } })
      return { id, updatedAt }
    })
    return 'error' in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result)
  } catch (e) { console.error('Meeting update', e); return NextResponse.json({ error: 'Görüşme güncellenemedi. Değişiklikler kaydedilmedi.' }, { status: 500 }) }
}
