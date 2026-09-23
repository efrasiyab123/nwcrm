import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { validatePropertyOffer } from '@/lib/customer-property-offers'
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await crmCurrentMember(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    let data, version: Date
    try {
      const body = await req.json()
      data = validatePropertyOffer(body)
      if (typeof body.updatedAt !== 'string' || !Number.isFinite(Date.parse(body.updatedAt)))
        throw new Error('Kayıt sürümü eksik. Listeyi yenileyin.')
      version = new Date(body.updatedAt)
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz bilgi' }, { status: 400 })
    }
    const input = data
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.customerPropertyOffer.findUnique({ where: { id } })
      if (!existing) return { error: 'Mülk kaydı bulunamadı', status: 404 }
      if (existing.customerId !== input.customerId) return { error: 'Mülkü sunan müşteri değiştirilemez.', status: 400 }
      if (
        input.photos.length !==
        (await tx.storedMedia.count({ where: { mediaKey: { in: input.photos.map((p) => p.split('/').pop()!) }, mimeType: 'image/jpeg' } }))
      )
        return { error: 'Fotoğraflardan biri bulunamadı.', status: 400 }
      const updatedAt = new Date(Math.max(Date.now(), version.getTime() + 1))
      const updated = await tx.customerPropertyOffer.updateMany({ where: { id, updatedAt: version }, data: { ...input, updatedAt } })
      if (!updated.count) return { error: 'Kayıt başka biri tarafından güncellendi. Formu kapatıp listeyi yenileyin.', status: 409 }
      await tx.personnelActionLog.create({
        data: {
          userId: member.id,
          action: 'CUSTOMER_PROPERTY_OFFER_UPDATED',
          entityType: 'CUSTOMER_PROPERTY_OFFER',
          entityId: id,
          entityLabel: input.title,
          payload: { before: JSON.parse(JSON.stringify(existing)), after: input },
        },
      })
      return { id, updatedAt }
    })
    return 'error' in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result)
  } catch (e) {
    console.error('Property offer PATCH', e)
    return NextResponse.json({ error: 'Değişiklikler kaydedilemedi.' }, { status: 500 })
  }
}
