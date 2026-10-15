import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { validatePropertyOffer } from '@/lib/customer-property-offers'
import { MAX_TALEP, addCustomerRoles, lockCustomer, newId, roleForTalep, validateQuickTalep, type QuickTalep } from '@/lib/customer-quick-actions'

// Customer scope is enforced by src/proxy.ts for every /api/customers/:id path.

class InputError extends Error {}

/** Validation helpers throw plain errors with user-facing Turkish messages. */
function validated<T>(fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    throw new InputError(e instanceof Error ? e.message : 'Geçersiz bilgi')
  }
}

const list = (value: unknown): QuickTalep[] => (Array.isArray(value) ? (value as QuickTalep[]) : [])

async function verifyPhotos(photos: string[]) {
  if (!photos.length) return
  const found = await prisma.storedMedia.count({ where: { mediaKey: { in: photos.map((p) => p.split('/').pop()!) }, mimeType: 'image/jpeg' } })
  if (found !== photos.length) throw new InputError('Fotoğraflardan biri bulunamadı. Tekrar yükleyin.')
}

/** Adds a request; optionally creates or links the property offered in exchange. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await crmCurrentMember(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => null)) as { talep?: unknown; takasTeklif?: unknown; takasTeklifId?: unknown } | null
    const talep = validated(() => validateQuickTalep(body?.talep, newId('talep')))
    const offer = body?.takasTeklif ? validated(() => validatePropertyOffer({ ...(body.takasTeklif as object), customerId: id })) : null
    if (offer) await verifyPhotos(offer.photos)
    const linkedOfferId = typeof body?.takasTeklifId === 'string' && body.takasTeklifId ? body.takasTeklifId : null

    const result = await prisma.$transaction(async (tx) => {
      const customer = await lockCustomer(tx, id)
      if (!customer) throw new InputError('Müşteri bulunamadı')
      const talepler = list(customer.talepler)
      if (talepler.length >= MAX_TALEP) throw new InputError(`Bir müşteride en fazla ${MAX_TALEP} talep olabilir. Eski bir talebi pasif yapıp düzenleyin.`)
      let offerId = linkedOfferId
      if (offerId && !(await tx.customerPropertyOffer.count({ where: { id: offerId, customerId: id } })))
        throw new InputError('Takas için seçilen mülk bu müşteriye ait değil.')
      if (offer) {
        const created = await tx.customerPropertyOffer.create({ data: { ...offer, createdById: member.id } })
        offerId = created.id
        await tx.personnelActionLog.create({
          data: { userId: member.id, action: 'CUSTOMER_PROPERTY_OFFER_CREATED', entityType: 'CUSTOMER_PROPERTY_OFFER', entityId: created.id, entityLabel: created.title, payload: { customerId: id, status: offer.status, takas: true } },
        })
      }
      const saved: QuickTalep = offerId ? { ...talep, takasTeklifId: offerId } : talep
      await tx.customer.update({ where: { id }, data: { talepler: [...talepler, saved] } })
      await addCustomerRoles(tx, id, customer.roles, offerId ? [roleForTalep(talep.islemTipi), 'OWNER'] : [roleForTalep(talep.islemTipi)])
      await tx.personnelActionLog.create({
        data: { userId: member.id, action: 'CUSTOMER_REQUEST_ADDED', entityType: 'CUSTOMER', entityId: id, entityLabel: customer.adSoyad, payload: { talepId: saved.id, takasTeklifId: offerId } },
      })
      return { talep: saved, offerId }
    })
    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    if (e instanceof InputError) return NextResponse.json({ error: e.message }, { status: 400 })
    console.error('Customer request POST', e)
    return NextResponse.json({ error: 'Talep kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}

/** Replaces one request by id, leaving the others untouched. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await crmCurrentMember(req)
    if (!member) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => null)) as { talep?: { id?: unknown } } | null
    const talepId = typeof body?.talep?.id === 'string' ? body.talep.id : ''
    if (!talepId) return NextResponse.json({ error: 'Düzenlenecek talep seçilmedi.' }, { status: 400 })
    const talep = validated(() => validateQuickTalep(body?.talep, talepId))
    const saved = await prisma.$transaction(async (tx) => {
      const customer = await lockCustomer(tx, id)
      if (!customer) throw new InputError('Müşteri bulunamadı')
      const talepler = list(customer.talepler)
      const index = talepler.findIndex((t) => t?.id === talepId)
      if (index < 0) throw new InputError('Talep bulunamadı. Sayfayı yenileyip tekrar deneyin.')
      const next: QuickTalep = { ...talep, ...(talepler[index].takasTeklifId ? { takasTeklifId: talepler[index].takasTeklifId } : {}) }
      await tx.customer.update({ where: { id }, data: { talepler: talepler.map((t, i) => (i === index ? next : t)) } })
      await tx.personnelActionLog.create({
        data: { userId: member.id, action: 'CUSTOMER_REQUEST_UPDATED', entityType: 'CUSTOMER', entityId: id, entityLabel: customer.adSoyad, payload: { talepId } },
      })
      return next
    })
    return NextResponse.json({ talep: saved })
  } catch (e) {
    if (e instanceof InputError) return NextResponse.json({ error: e.message }, { status: 400 })
    console.error('Customer request PUT', e)
    return NextResponse.json({ error: 'Talep güncellenemedi. Lütfen tekrar deneyin.' }, { status: 500 })
  }
}
