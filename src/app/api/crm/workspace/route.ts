import { NextRequest, NextResponse } from 'next/server'
import { canonicalPropertyType, roomCount } from '@/lib/property-taxonomy'
import { Prisma } from '@prisma/client'
import { randomBytes, createHash } from 'node:crypto'
import { prisma } from '@/lib/db'
import { currentAccess, isAdmin, permits } from '@/lib/access-control'
import { customerOfficeWhere, userOfficeWhere, withCustomerOffice } from '@/lib/office-scope'
import { DEAL_STAGES, commissionSplit, money } from '@/lib/crm-workflow'
import { createTask, listTasks } from '@/lib/task-store'

const text = (value: unknown, max = 2000) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const date = (value: unknown) => {
  const d = new Date(String(value))
  if (!Number.isFinite(d.getTime())) throw new Error('Geçersiz tarih')
  return d
}
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
/** Advisors who made a sale and each one's commission amount; null when the request names a single seller. */
function saleSellers(value: unknown): { userId: string; share: number }[] | null {
  if (!Array.isArray(value) || !value.length) return null
  if (value.length > 6) throw new Error('En fazla 6 danışman seçilebilir')
  const sellers = value.map((row) => {
    const userId = text((row as { userId?: unknown })?.userId, 100)
    if (!userId) throw new Error('Satışı yapan danışmanı seçin')
    const raw = (row as { share?: unknown })?.share
    return { userId, share: raw === '' || raw == null ? 0 : money(raw) }
  })
  if (new Set(sellers.map((s) => s.userId)).size !== sellers.length) throw new Error('Aynı danışman iki kez seçilemez')
  return sellers
}
const wide = (m: NonNullable<Awaited<ReturnType<typeof currentAccess>>>) =>
  isAdmin(m.role) || m.role === 'Manager' || permits(m, 'finans.closing-prim.goruntule')
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const propertyId = req.nextUrl.searchParams.get('propertyId') || undefined
  const customerId = req.nextUrl.searchParams.get('customerId') || undefined
  const officeCustomers = customerOfficeWhere(actor)
  const [deals, users, properties, customers, tasks, offered, meetings] = await Promise.all([
    prisma.crmDeal.findMany({
      where: { propertyId, customerId, customer: officeCustomers, ...(!wide(actor) ? { advisorId: actor.id } : {}) },
      include: {
        customer: { select: { id: true, adSoyad: true } },
        property: { select: { id: true, title: true } },
        offers: { orderBy: { createdAt: 'desc' } },
        events: { orderBy: { createdAt: 'desc' } },
        payments: { orderBy: { paidAt: 'desc' } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 500,
    }),
    prisma.user.findMany({ where: userOfficeWhere(actor), select: { id: true, firstName: true, lastName: true, email: true, isActive: true }, orderBy: { firstName: 'asc' } }),
    prisma.property.findMany({
      where: {
        ...(propertyId ? { id: propertyId } : {}),
      },
      select: {
        id: true,
        title: true,
        price: true,
        currency: true,
        status: true,
        uploadedById: true,
        portfolioAdvisorId: true,
        createdAt: true,
        deletedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
    prisma.customer.findMany({
      where: withCustomerOffice(actor, customerId ? { id: customerId } : {}),
      select: { id: true, adSoyad: true, advisorId: true, kaynak: true, createdAt: true, updatedAt: true },
      orderBy: { createdAt: 'desc' },
      take: 500,
    }),
    listTasks(),
    prisma.customerPropertyOffer.findMany({
      where: { convertedPropertyId: null, status: 'AGREED', customer: officeCustomers, ...(!wide(actor) ? { createdById: actor.id } : {}) },
      select: { id: true, title: true, customerId: true },
      take: 100,
    }),
    prisma.crmMeeting.findMany({
      where: { customerId, customer: officeCustomers, ...(!wide(actor) ? { actorId: actor.id } : {}) },
      include: { properties: true },
      orderBy: { occurredAt: 'desc' },
      take: 200,
    }),
  ])
  const [selections, activity] = await Promise.all([
    prisma.crmSharedSelection.findMany({
      where: {
        customerId: customerId ?? (actor.networkAdmin ? undefined : { in: (await prisma.customer.findMany({ where: officeCustomers, select: { id: true } })).map((c) => c.id) }),
        ...(!wide(actor) ? { createdById: actor.id } : {}),
      },
      select: { id: true, customerId: true, propertyIds: true, responses: true, expiresAt: true, revokedAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.personnelActionLog.findMany({
      where: {
        entityType: 'CUSTOMER',
        ...(customerId ? { entityId: customerId } : !wide(actor) || !actor.networkAdmin ? { entityId: { in: customers.map((c) => c.id) } } : {}),
      },
      select: { id: true, action: true, entityId: true, payload: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ])
  // Tasks linked to another office's customer stay with that office.
  const taskCustomerIds = [...new Set(tasks.map((t) => t.customerId).filter((id): id is string => !!id))]
  const visibleTaskCustomers = new Set(
    actor.networkAdmin ? taskCustomerIds : (await prisma.customer.findMany({ where: withCustomerOffice(actor, { id: { in: taskCustomerIds } }), select: { id: true } })).map((c) => c.id),
  )
  const officeUserIds = new Set(users.map((u) => u.id))
  return NextResponse.json({
    deals,
    users,
    properties,
    customers,
    offered,
    meetings,
    selections,
    activity,
    tasks: tasks.filter(
      (t) =>
        (wide(actor) || t.createdByUserId === actor.id || t.assigneeUserIds?.includes(actor.id)) &&
        (t.customerId ? visibleTaskCustomers.has(t.customerId) : officeUserIds.has(t.createdByUserId)) &&
        (!propertyId || t.propertyId === propertyId) &&
        (!customerId || t.customerId === customerId),
    ),
    canManage: wide(actor),
    canPay: isAdmin(actor.role) || permits(actor, 'finans.closing-prim.duzenle'),
    actorId: actor.id,
  })
}
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const b = await req.json()
    const action = text(b.action)
    const permission = ['CREATE', 'FOLLOW_UP', 'SHARE', 'CONVERT'].includes(action) ? 'crm.musteri.ekle' : 'crm.musteri.duzenle'
    if (!permits(actor, permission) && !(['CLOSE', 'SELL', 'PAYMENT'].includes(action) && permits(actor, 'finans.closing-prim.duzenle')))
      return NextResponse.json({ error: 'Bu işlem için düzenleme yetkisi gerekli' }, { status: 403 })
    if (action === 'REVOKE_SHARE') {
      // Only selections of customers this office can see may be revoked.
      const selection = await prisma.crmSharedSelection.findUnique({ where: { id: text(b.id) }, select: { customerId: true } })
      if (!selection || !(await prisma.customer.count({ where: withCustomerOffice(actor, { id: selection.customerId }) }))) throw new Error('Seçki bulunamadı')
      const changed = await prisma.crmSharedSelection.updateMany({
        where: { id: text(b.id), ...(!wide(actor) ? { createdById: actor.id } : {}) },
        data: { revokedAt: new Date() },
      })
      return NextResponse.json({ success: changed.count === 1 })
    }
    if (action === 'FOLLOW_UP') {
      const customer = await prisma.customer.findFirst({ where: { id: text(b.customerId), ...(!wide(actor) ? { advisorId: actor.id } : {}) } })
      if (!customer) throw new Error('Müşteri bulunamadı veya yetkiniz yok')
      const dueDate = date(b.dueDate).toISOString()
      const assignee = wide(actor) ? text(b.advisorId) || actor.id : actor.id
      if (!(await prisma.user.count({ where: { id: assignee, isActive: true } }))) throw new Error('Aktif danışman seçin')
      const task = await createTask({
        title: text(b.title) || `${customer.adSoyad} ile takip görüşmesi`,
        taskType: 'Müşteri takibi',
        customerId: customer.id,
        propertyId: text(b.propertyId) || undefined,
        dueDate,
        assigneeUserIds: [assignee],
        createdByUserId: actor.id,
      })
      return NextResponse.json(task, { status: 201 })
    }
    if (action === 'SHARE') {
      const customer = await prisma.customer.findFirst({ where: withCustomerOffice(actor, { id: text(b.customerId), ...(!wide(actor) ? { advisorId: actor.id } : {}) }) })
      const propertyIds = Array.isArray(b.propertyIds)
        ? ([...new Set(b.propertyIds.filter((id: unknown) => typeof id === 'string'))] as string[])
        : []
      if (!customer || !propertyIds.length || propertyIds.length > 10) throw new Error('Müşteri ve 1–10 mülk seçin')
      if (
        (await prisma.property.count({
          // Listings are shared across the network, so any active listing can go into a selection.
          where: { id: { in: propertyIds }, deletedAt: null },
        })) !== propertyIds.length
      )
        throw new Error('Mülk bulunamadı veya yetkiniz yok')
      const token = randomBytes(32).toString('base64url')
      await prisma.crmSharedSelection.create({
        data: {
          customerId: customer.id,
          propertyIds,
          tokenHash: createHash('sha256').update(token).digest('hex'),
          expiresAt: new Date(Date.now() + 7 * 86400000),
          createdById: actor.id,
        },
      })
      return NextResponse.json({ url: `/public/secim/${token}`, expiresInDays: 7 })
    }
    const result = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(823743)`
        const activeUser = async (id: string) => {
          if (!(await tx.user.count({ where: { id, isActive: true } }))) throw new Error('Aktif danışman seçin')
          return id
        }
        if (action === 'CONVERT') {
          const offer = await tx.customerPropertyOffer.findUnique({ where: { id: text(b.id) }, include: { customer: true } })
          if (!offer || (!wide(actor) && offer.createdById !== actor.id)) throw new Error('Mülk bulunamadı veya yetkiniz yok')
          if (offer.convertedPropertyId) return { propertyId: offer.convertedPropertyId }
          if (offer.status !== 'AGREED') throw new Error('Önce sunulan mülkü Anlaşıldı durumuna getirin')
          const advisorId = wide(actor) ? await activeUser(text(b.advisorId) || actor.id) : actor.id
          const property = await tx.property.create({
            data: {
              officeId: actor.officeId,
              title: offer.title,
              description: offer.description,
              type: offer.transactionType === 'RENT' ? 'Kiralik' : 'Satilik',
              propertyType: canonicalPropertyType(offer.propertyType),
              status: 'Passive',
              publishOnWebsite: false,
              ownerCustomerId: offer.customerId,
              ownerName: offer.customer.adSoyad,
              ownerPhone: offer.customer.telefon,
              city: offer.city,
              district: offer.district,
              neighborhood: offer.neighborhood,
              address: offer.address,
              price: offer.price === null ? null : Number(offer.price),
              currency: offer.currency,
              sqftGross: offer.area,
              rooms: offer.rooms || null,
              bedrooms: roomCount(offer.rooms),
              latitude: offer.latitude,
              longitude: offer.longitude,
              mainimage: offer.photos[0]?.split('/').pop(),
              uploadedById: actor.id,
              portfolioAdvisorId: advisorId,
              images: { create: offer.photos.map((url) => ({ url: url.split('/').pop()! })) },
            },
          })
          await tx.customerPropertyOffer.update({ where: { id: offer.id }, data: { convertedPropertyId: property.id } })
          await tx.personnelActionLog.create({
            data: {
              userId: actor.id,
              action: 'OFFER_CONVERTED_TO_DRAFT',
              entityType: 'PROPERTY',
              entityId: property.id,
              payload: { offerId: offer.id },
            },
          })
          return { propertyId: property.id }
        }
        if (action === 'ASSIGN_PROPERTY') {
          if (!wide(actor)) throw new Error('Yönetici yetkisi gerekli')
          const property = await tx.property.findUniqueOrThrow({ where: { id: text(b.propertyId) } })
          const advisorId = await activeUser(text(b.advisorId))
          await tx.property.update({ where: { id: property.id }, data: { portfolioAdvisorId: advisorId } })
          await tx.personnelActionLog.create({
            data: {
              userId: actor.id,
              action: 'PORTFOLIO_ADVISOR_CHANGED',
              entityType: 'PROPERTY',
              entityId: property.id,
              payload: { before: property.portfolioAdvisorId, after: advisorId },
            },
          })
          return { success: true }
        }
        if (action === 'CREATE') {
          const advisorId = wide(actor) ? await activeUser(text(b.advisorId) || actor.id) : actor.id
          const customer = await tx.customer.findFirst({ where: { id: text(b.customerId), ...(!wide(actor) ? { advisorId: actor.id } : {}) } })
          const property = await tx.property.findFirst({
            where: { id: text(b.propertyId), deletedAt: null, status: { not: 'Sold' }, ...(!wide(actor) ? { portfolioAdvisorId: actor.id } : {}) },
          })
          if (!customer || !property) throw new Error('Müşteri veya mülk bulunamadı / yetkiniz yok')
          const existing = await tx.crmDeal.findFirst({
            where: { customerId: customer.id, propertyId: property.id, stage: { notIn: ['WON', 'LOST'] } },
          })
          if (existing) throw new Error('Bu müşteri ve mülk için açık fırsat zaten var')
          const deal = await tx.crmDeal.create({
            data: {
              customerId: customer.id,
              propertyId: property.id,
              advisorId,
              currency: property.currency,
              createdById: actor.id,
              nextAction: text(b.nextAction),
              nextActionAt: b.nextActionAt ? date(b.nextActionAt) : null,
            },
          })
          await tx.crmDealEvent.create({ data: { dealId: deal.id, actorId: actor.id, action, data: {} } })
          return deal
        }
        // "Satıldı" on a listing: one step that finds (or opens) the buyer's opportunity and closes it below.
        let dealId = text(b.id)
        let version: unknown = b.updatedAt
        let step = action
        if (action === 'SELL') {
          if (!wide(actor)) throw new Error('Satış kaydı için yönetici veya finans yetkisi gerekli')
          const customer = await tx.customer.findFirst({ where: withCustomerOffice(actor, { id: text(b.customerId) }), select: { id: true } })
          if (!customer) throw new Error('Alıcı müşteriyi seçin')
          const property = await tx.property.findFirst({ where: { id: text(b.propertyId), deletedAt: null }, select: { id: true, status: true, currency: true, portfolioAdvisorId: true } })
          if (!property) throw new Error('Mülk bulunamadı veya arşivde')
          if (property.status === 'Sold') throw new Error('Mülk zaten satılmış')
          const openDeal =
            (await tx.crmDeal.findFirst({ where: { customerId: customer.id, propertyId: property.id, stage: { notIn: ['WON', 'LOST'] } } })) ??
            (await tx.crmDeal.create({
              data: {
                customerId: customer.id,
                propertyId: property.id,
                advisorId: await activeUser(saleSellers(b.sellers)?.[0].userId || text(b.closedById) || property.portfolioAdvisorId || actor.id),
                currency: property.currency,
                createdById: actor.id,
                nextAction: '',
              },
            }))
          dealId = openDeal.id
          version = openDeal.updatedAt.toISOString()
          step = 'CLOSE'
        }
        const deal = await tx.crmDeal.findUnique({ where: { id: dealId } })
        if (!deal || (!wide(actor) && deal.advisorId !== actor.id)) throw new Error('Fırsat bulunamadı veya yetkiniz yok')
        if (version !== deal.updatedAt.toISOString()) throw new Error('Kayıt değişti. Yenileyip tekrar deneyin')
        let updated = deal
        if (action === 'OFFER') {
          if (['WON', 'LOST'].includes(deal.stage)) throw new Error('Kapanmış fırsata teklif eklenemez')
          if (!['BUYER', 'OWNER'].includes(b.side)) throw new Error('Teklif tarafını seçin')
          await tx.crmNegotiation.create({
            data: {
              dealId: deal.id,
              side: b.side,
              amount: money(b.amount),
              currency: deal.currency,
              note: text(b.note),
              validUntil: b.validUntil ? date(b.validUntil) : null,
              createdById: actor.id,
            },
          })
          updated = await tx.crmDeal.update({ where: { id: deal.id }, data: { stage: 'OFFER' } })
        } else if (action === 'UPDATE') {
          if (!Object.hasOwn(DEAL_STAGES, b.stage) || b.stage === 'WON' || deal.stage === 'WON')
            throw new Error('Geçersiz aşama; satış için Satışı tamamla işlemini kullanın')
          if (b.stage === 'LOST' && !text(b.lostReason)) throw new Error('Kaybedilme nedenini yazın')
          updated = await tx.crmDeal.update({
            where: { id: deal.id },
            data: {
              stage: b.stage,
              nextAction: text(b.nextAction),
              nextActionAt: b.nextActionAt ? date(b.nextActionAt) : null,
              lostReason: text(b.lostReason),
            },
          })
        } else if (step === 'CLOSE') {
          if (!wide(actor)) throw new Error('Satış kapama için yönetici veya finans yetkisi gerekli')
          if (['WON', 'LOST'].includes(deal.stage)) throw new Error('Fırsat zaten kapanmış')
          const property = await tx.property.findUniqueOrThrow({ where: { id: deal.propertyId } })
          if (property.status === 'Sold') throw new Error('Mülk zaten satılmış')
          // Several advisors may share one sale; the deal keeps the total and each one's amount.
          const sellers = saleSellers(b.sellers)
          const sellersTotal = sellers ? Math.round(sellers.reduce((sum, s) => sum + s.share * 100, 0)) / 100 : null
          const split = commissionSplit(b.commissionTotal, sellersTotal ?? b.advisorShare)
          const closedById = await activeUser(sellers ? sellers[0].userId : text(b.closedById))
          if (sellers) for (const s of sellers.slice(1)) await activeUser(s.userId)
          updated = await tx.crmDeal.update({
            where: { id: deal.id },
            data: { stage: 'WON', agreedPrice: money(b.agreedPrice), ...split, closedById, ...(sellers ? { sellers: json(sellers) } : {}), closedAt: new Date(), nextAction: '', nextActionAt: null },
          })
          await tx.property.update({ where: { id: deal.propertyId }, data: { status: 'Sold', publishOnWebsite: false } })
          await tx.smartMatch.updateMany({ where: { propertyId: deal.propertyId }, data: { score: 0 } })
          // Close competing opportunities in the same transaction; preserve their history.
          const competing = await tx.crmDeal.findMany({
            where: { propertyId: deal.propertyId, id: { not: deal.id }, stage: { notIn: ['WON', 'LOST'] } },
          })
          for (const other of competing) {
            await tx.crmDeal.update({
              where: { id: other.id },
              data: { stage: 'LOST', lostReason: 'Mülk başka bir müşteriye satıldı', nextActionAt: null },
            })
            await tx.crmDealEvent.create({ data: { dealId: other.id, actorId: actor.id, action: 'PROPERTY_SOLD', data: { closingDealId: deal.id } } })
          }
        } else if (action === 'PAYMENT') {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(823744)`
          if (await tx.closingRecord.count({ where: { sourceId: `crm:${deal.id}` } })) throw new Error('Bu satış prim hesabına aktarıldı. Ödemeyi Personel Kazançları ekranından yapın.')
          if (!isAdmin(actor.role) && !permits(actor, 'finans.closing-prim.duzenle')) throw new Error('Finans yetkisi gerekli')
          if (deal.stage !== 'WON' || deal.advisorShare === null) throw new Error('Önce satışı tamamlayın')
          const amount = money(b.amount),
            reference = text(b.reference, 100)
          if (amount <= 0 || !reference) throw new Error('Pozitif ödeme tutarı ve dekont/referans gerekli')
          if (Math.round((Number(deal.paidToAdvisor) + amount) * 100) > Math.round(Number(deal.advisorShare) * 100))
            throw new Error('Ödeme kalan danışman alacağını aşamaz')
          await tx.crmCommissionPayment.create({ data: { dealId: deal.id, amount, reference, actorId: actor.id } })
          updated = await tx.crmDeal.update({ where: { id: deal.id }, data: { paidToAdvisor: { increment: amount } } })
        } else throw new Error('Geçersiz işlem')
        await tx.crmDealEvent.create({
          data: { dealId: deal.id, actorId: actor.id, action: step, data: json({ before: deal, after: updated, note: text(b.note) }) },
        })
        return updated
      },
      { timeout: 30000 },
    )
    return NextResponse.json(result)
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError)
      return NextResponse.json(
        { error: e.code === 'P2002' ? 'Bu kayıt/referans zaten var' : 'İlişkili kayıt değişmiş olabilir. Yenileyin.' },
        { status: 409 },
      )
    return NextResponse.json({ error: e instanceof Error ? e.message : 'İşlem tamamlanamadı' }, { status: 400 })
  }
}
