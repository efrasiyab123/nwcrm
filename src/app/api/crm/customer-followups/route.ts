import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { followUpKey, listCustomerFollowUps } from '@/lib/crm-customer-followups'
import { followUpScope } from '@/lib/crm-customer-followup-rules'
import { withCustomerOffice } from '@/lib/office-scope'

export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(actor, 'crm.musteri.goruntule')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  try {
    const items = await listCustomerFollowUps(actor, req.nextUrl.searchParams.get('customerId') || undefined)
    return NextResponse.json({ items, canEdit: permits(actor, 'crm.musteri.duzenle') })
  } catch (error) {
    console.error('Customer follow-ups GET:', error)
    return NextResponse.json({ error: 'Müşteri takipleri yüklenemedi' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(actor, 'crm.musteri.duzenle')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (
    !body ||
    typeof body.customerId !== 'string' ||
    !['SNOOZE', 'CLOSE', 'REOPEN'].includes(body.action) ||
    (body.version !== null && typeof body.version !== 'string') ||
    (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 2000))
  ) {
    return NextResponse.json({ error: 'Geçersiz takip bilgisi' }, { status: 400 })
  }
  const note = (body.note || '').trim()
  if (body.action === 'CLOSE' && !note) return NextResponse.json({ error: 'Kapatma nedenini veya sonucu yazın' }, { status: 400 })
  const now = new Date()
  const dueAt = body.action === 'SNOOZE' && typeof body.dueAt === 'string' ? new Date(body.dueAt) : now
  if (body.action === 'SNOOZE' && (!Number.isFinite(dueAt.getTime()) || dueAt <= now)) {
    return NextResponse.json({ error: 'İleri bir takip tarihi seçin' }, { status: 400 })
  }
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(823744)`
      const customer = await tx.customer.findFirst({ where: withCustomerOffice(actor, { id: body.customerId, ...followUpScope(actor) }), select: { id: true, adSoyad: true } })
      if (!customer) return NextResponse.json({ error: 'Müşteri bulunamadı veya yetkiniz yok' }, { status: 404 })
      const id = followUpKey(customer.id)
      const previous = await tx.crmAccessPolicy.findUnique({ where: { id } })
      if ((previous?.updatedAt.toISOString() ?? null) !== body.version) {
        return NextResponse.json({ error: 'Bu takip başka bir işlemle güncellendi. Listeyi yenileyin.' }, { status: 409 })
      }
      const data = { dueAt: dueAt.toISOString(), closedAt: body.action === 'CLOSE' ? now.toISOString() : '', note, reviewedAt: now.toISOString() }
      await tx.crmAccessPolicy.upsert({ where: { id }, create: { id, data }, update: { data } })
      await tx.personnelActionLog.create({
        data: {
          userId: actor.id,
          action: `CUSTOMER_FOLLOWUP_${body.action}`,
          entityType: 'CUSTOMER',
          entityId: customer.id,
          entityLabel: customer.adSoyad,
          payload: { before: previous?.data ?? null, after: data },
        },
      })
      return NextResponse.json({ success: true })
    })
  } catch (error) {
    console.error('Customer follow-ups PATCH:', error)
    return NextResponse.json({ error: 'Takip kaydedilemedi' }, { status: 500 })
  }
}
