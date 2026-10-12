import { NextRequest } from 'next/server'
import { Prisma } from '@prisma/client'
import { currentAccess, permits, allRecords } from '@/lib/access-control'
import { managesAllProperties } from '@/lib/shared-record-access'
import { prisma } from '@/lib/db'
import { customerScope, propertyScope } from '@/lib/crm-assistant-data'
import { chatReply } from '@/lib/crm-assistant-conversations'
import { listTasks } from '@/lib/task-store'
import { isActiveTalep, scoreTalepWithProperty } from '@/lib/smart-match/scoring'
import { requestAllowsProperty } from '@/lib/crm-assistant-property-search'
import type { TalepLike } from '@/lib/smart-match/types'
import { POST as shareSelection } from '@/app/api/crm/workspace/route'
import { istanbulDateTime } from '@/lib/crm-assistant-rules'
import { validateMeeting } from '@/lib/crm-meetings'
export const runtime = 'nodejs'
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const customerId = req.nextUrl.searchParams.get('customerId') || undefined
  const q = (req.nextUrl.searchParams.get('q') || '').slice(0, 100)
  const [customers, properties, tasks, preference, activity, deals, tapu] = await Promise.all([
    prisma.customer.findMany({
      where: { AND: [customerScope(actor), ...(customerId ? [{ id: customerId }] : [])] },
      take: 500,
      orderBy: { adSoyad: 'asc' },
      select: { id: true, adSoyad: true, talepler: true, updatedAt: true },
    }),
    permits(actor, 'ilan.goruntule')
      ? prisma.property.findMany({
          where: {
            AND: [
              propertyScope(actor),
              ...(q
                ? [
                    {
                      OR: [
                        { title: { contains: q, mode: 'insensitive' as const } },
                        { city: { contains: q, mode: 'insensitive' as const } },
                        { district: { contains: q, mode: 'insensitive' as const } },
                      ],
                    },
                  ]
                : []),
            ],
          },
          take: 500,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            title: true,
            description: true,
            type: true,
            propertyType: true,
            status: true,
            price: true,
            currency: true,
            city: true,
            district: true,
            neighborhood: true,
            rooms: true,
            bedrooms: true,
            bathrooms: true,
            sqftGross: true,
            sqftNet: true,
            mainimage: true,
            latitude: true,
            longitude: true,
            updatedAt: true,
            createdAt: true,
          },
        })
      : [],
    permits(actor, 'yonetim.gorevler.goruntule') ? listTasks() : [],
    prisma.assistantPreference.findUnique({ where: { userId: actor.id } }),
    prisma.personnelActionLog.findMany({
      where: {
        userId: actor.id,
        action: { in: ['CRM_ASSISTANT_APPLIED', 'ASSISTANT_PROPERTY_EDIT', 'ASSISTANT_UNDO', 'ASSISTANT_MEETING', 'ASSISTANT_TOUR'] },
      },
      take: 30,
      orderBy: { createdAt: 'desc' },
      select: { id: true, action: true, entityLabel: true, entityId: true, createdAt: true },
    }),
    permits(actor, 'ilan.goruntule')
      ? prisma.crmDeal.findMany({
          where: {
            AND: [{ customer: customerScope(actor) }, { property: propertyScope(actor) }],
            ...(!allRecords(actor.role) ? { advisorId: actor.id } : {}),
            ...(customerId ? { customerId } : {}),
          },
          take: 100,
          orderBy: { updatedAt: 'desc' },
          select: {
            id: true,
            stage: true,
            nextAction: true,
            nextActionAt: true,
            customer: { select: { adSoyad: true, id: true } },
            property: { select: { title: true, id: true } },
            offers: { orderBy: { createdAt: 'desc' }, take: 5, select: { side: true, amount: true, currency: true, note: true, createdAt: true } },
          },
        })
      : [],
    permits(actor, 'tapu.transactions.goruntule')
      ? prisma.tapuTransaction.findMany({
          where: { property: propertyScope(actor), status: { notIn: ['TRANSFER_COMPLETED', 'CANCELLED'] } },
          take: 100,
          select: {
            id: true,
            status: true,
            notes: true,
            randevuTarihi: true,
            property: { select: { title: true } },
            documents: { where: { isActiveVersion: true }, select: { id: true, originalFileName: true, docType: true } },
          },
        })
      : [],
  ])
  const matches = []
  for (const customer of customers) {
    const requests = Array.isArray(customer.talepler) ? (customer.talepler as TalepLike[]).filter((t) => t && isActiveTalep(t)) : []
    for (const property of properties) {
      if (!['Active', 'Aktif'].includes(property.status)) continue
      const ranked = requests
        .filter((t) => requestAllowsProperty(t, property))
        .map((t) => ({ request: t, ...scoreTalepWithProperty(t, property) }))
        .sort((a, b) => b.score - a.score)
      if (ranked[0]?.score >= 50)
        matches.push({
          customerId: customer.id,
          customer: customer.adSoyad,
          propertyId: property.id,
          score: ranked[0].score,
          reasons: ranked[0].parts.map((p) => `${p.label}: ${p.reason || (p.matched ? 'Uyumlu' : 'Uyum doğrulanmadı')}`),
        })
    }
  }
  matches.sort((a, b) => b.score - a.score)
  const ownTasks = tasks
    .filter(
      (t) =>
        !['DONE', 'ARCHIVED'].includes(t.status) &&
        (t.assigneeUserId === actor.id || t.assigneeUserIds?.includes(actor.id) || t.createdByUserId === actor.id),
    )
    .sort((a, b) => (a.dueDate || 'z').localeCompare(b.dueDate || 'z'))
    .slice(0, 100)
  const checks = tapu.length
    ? await prisma.personnelActionLog.findMany({
        where: { action: 'ASSISTANT_TAPU_CHECK', entityId: { in: tapu.map((t) => t.id) } },
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: { entityId: true, payload: true },
      })
    : []
  return chatReply({
    customers: customers.map(({ talepler, ...c }) => ({ ...c, requestCount: Array.isArray(talepler) ? talepler.length : 0 })),
    properties,
    matches: matches.slice(0, 100),
    tasks: ownTasks,
    preference: preference?.data || {},
    activity,
    deals,
    tapu: tapu.map((t) => ({ ...t, checks: checks.find((c) => c.entityId === t.id)?.payload || {} })),
    limited: customers.length === 500 || properties.length === 500,
    generatedAt: new Date().toISOString(),
  })
}
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const b = await req.json().catch(() => ({}))
  try {
    if (b.action === 'preferences') {
      const data = { duration: Number(b.duration), style: String(b.style || '').slice(0, 300), checklist: String(b.checklist || '').slice(0, 2000) }
      if (![15, 30, 45, 60, 90, 120].includes(data.duration)) throw new Error('Toplantı süresi seçin.')
      await prisma.assistantPreference.upsert({ where: { userId: actor.id }, create: { userId: actor.id, data }, update: { data } })
      return chatReply({ ok: true })
    }
    if (b.action === 'share') {
      if (!permits(actor, 'ilan.goruntule')) throw new Error('İlan görüntüleme yetkisi gerekli.')
      const ids = Array.isArray(b.propertyIds) ? ([...new Set(b.propertyIds.filter((id: unknown) => typeof id === 'string'))] as string[]) : []
      if (!ids.length || ids.length > 10) throw new Error('1–10 ilan seçin.')
      if (
        !(await prisma.customer.count({ where: { AND: [customerScope(actor), { id: String(b.customerId) }] } })) ||
        (await prisma.property.count({ where: { AND: [propertyScope(actor), { id: { in: ids } }] } })) !== ids.length
      )
        throw new Error('Seçilen kayıtlara erişiminiz yok.')
      return shareSelection(
        new NextRequest(new URL('/api/crm/workspace', req.url), {
          method: 'POST',
          headers: req.headers,
          body: JSON.stringify({ action: 'SHARE', customerId: b.customerId, propertyIds: ids }),
        }),
      )
    }
    if (b.action === 'checklist') {
      if (
        !permits(actor, 'tapu.transactions.duzenle') ||
        typeof b.label !== 'string' ||
        !b.label.trim() ||
        b.label.length > 150 ||
        typeof b.done !== 'boolean'
      )
        throw new Error('Evrak takip yetkisi ve geçerli alan gerekli.')
      await prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
        if (!(await tx.tapuTransaction.count({ where: { id: String(b.id), property: propertyScope(actor) } })))
          throw new Error('Tapu dosyasına erişiminiz yok.')
        const last = await tx.personnelActionLog.findFirst({
          where: { action: 'ASSISTANT_TAPU_CHECK', entityId: b.id },
          orderBy: { createdAt: 'desc' },
        })
        const checks = (last?.payload || {}) as Record<string, boolean>
        if (Object.keys(checks).length >= 40 && !(b.label in checks)) throw new Error('En fazla 40 kontrol maddesi kullanılabilir.')
        await tx.personnelActionLog.create({
          data: {
            userId: actor.id,
            action: 'ASSISTANT_TAPU_CHECK',
            entityType: 'TAPU',
            entityId: b.id,
            entityLabel: b.label,
            payload: { ...checks, [b.label]: b.done },
          },
        })
      })
      return chatReply({ ok: true })
    }
    if (!/^[a-zA-Z0-9-]{8,80}$/.test(b.requestId || '')) throw new Error('Geçerli işlem kimliği gerekli.')
    const receipt = await prisma.personnelActionLog.findFirst({ where: { userId: actor.id, entityId: b.requestId } })
    if (receipt) return chatReply({ ok: true, id: receipt.id })
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
      const receipt = await tx.personnelActionLog.findFirst({ where: { userId: actor.id, entityId: b.requestId } })
      if (receipt) return receipt
      if (b.action === 'tour') {
        if (!permits(actor, 'yonetim.gorevler.ekle') || !permits(actor, 'ilan.goruntule')) throw new Error('Görev ve ilan yetkisi gerekli.')
        const ids = Array.isArray(b.propertyIds) ? ([...new Set(b.propertyIds.filter((id: unknown) => typeof id === 'string'))] as string[]) : []
        if (!ids.length || ids.length > 10 || ![30, 45, 60, 90, 120].includes(b.slot)) throw new Error('1–10 ilan ve ziyaret aralığı seçin.')
        const due = istanbulDateTime(String(b.start).slice(0, 10), String(b.start).slice(11, 16))
        const customer = await tx.customer.findFirst({
          where: { AND: [customerScope(actor), { id: String(b.customerId) }] },
          select: { id: true, adSoyad: true },
        })
        if (!customer) throw new Error('Müşteriye erişiminiz yok.')
        const properties = await tx.property.findMany({
          where: { AND: [propertyScope(actor), { id: { in: ids } }] },
          select: { id: true, title: true },
        })
        if (properties.length !== ids.length) throw new Error('İlanlara erişiminiz yok.')
        for (let i = 0; i < ids.length; i++) {
          const id = `tour-${b.requestId}-${i}`,
            property = properties.find((p) => p.id === ids[i])!
          await tx.crmTask.create({
            data: {
              id,
              customerId: customer.id,
              propertyId: property.id,
              data: {
                id,
                title: `${customer.adSoyad} — ${property.title}`,
                customerId: customer.id,
                propertyId: property.id,
                taskType: 'Yer gösterimi',
                status: 'NEW',
                boardId: 'default-board',
                assigneeUserId: actor.id,
                assigneeUserIds: [actor.id],
                createdByUserId: actor.id,
                dueDate: new Date(Date.parse(due) + i * b.slot * 60000).toISOString(),
                durationMinutes: b.slot,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                description: 'Gösterim turu. Saat ve ulaşım süresi kullanıcı tarafından onaylandı.',
              },
            },
          })
        }
        return tx.personnelActionLog.create({
          data: {
            userId: actor.id,
            action: 'ASSISTANT_TOUR',
            entityType: 'CUSTOMER',
            entityId: b.requestId,
            entityLabel: `${customer.adSoyad}: ${ids.length} gösterim takvime eklendi`,
            payload: { propertyIds: ids },
          },
        })
      }
      if (b.action === 'meeting') {
        if (!permits(actor, 'crm.musteri.duzenle')) throw new Error('Müşteri düzenleme yetkisi gerekli.')
        const input = validateMeeting(b.input)
        if (!(await tx.customer.count({ where: { AND: [customerScope(actor), { id: input.customerId }] } })))
          throw new Error('Müşteriye erişiminiz yok.')
        if (
          input.properties.length !==
          (await tx.property.count({ where: { AND: [propertyScope(actor), { id: { in: input.properties.map((p) => p.propertyId) } }] } }))
        )
          throw new Error('İlanlara erişiminiz yok.')
        const row = await tx.crmMeeting.create({
          data: {
            id: `ai-${b.requestId}`,
            ...input,
            occurredAt: new Date(input.occurredAt),
            actorId: actor.id,
            properties: { create: input.properties },
          },
        })
        return tx.personnelActionLog.create({
          data: {
            userId: actor.id,
            action: 'ASSISTANT_MEETING',
            entityType: 'CUSTOMER',
            entityId: b.requestId,
            entityLabel: 'Görüşme notu kaydedildi',
            payload: { targetId: row.id },
          },
        })
      }
      if (!permits(actor, 'ilan.duzenle')) throw new Error('İlan düzenleme yetkisi gerekli.')
      const editScope: Prisma.PropertyWhereInput = { deletedAt: null, ...(!managesAllProperties(actor.role) ? { uploadedById: actor.id } : {}) }
      if (b.action === 'undo') {
        const log = await tx.personnelActionLog.findFirst({ where: { id: b.logId, userId: actor.id, action: 'ASSISTANT_PROPERTY_EDIT' } })
        const p = log?.payload as { targetId: string; version: string; before: Record<string, unknown> } | null
        if (!p) throw new Error('Geri alınabilir işlem bulunamadı.')
        const changed = await tx.property.updateMany({
          where: { AND: [editScope, { id: p.targetId, updatedAt: new Date(p.version) }] },
          data: p.before,
        })
        if (!changed.count) throw new Error('İlan daha sonra değişmiş. Otomatik geri alma yapılmadı.')
        return tx.personnelActionLog.create({
          data: {
            userId: actor.id,
            action: 'ASSISTANT_UNDO',
            entityType: 'PROPERTY',
            entityId: b.requestId,
            entityLabel: 'İlan değişikliği geri alındı',
            payload: { original: log!.id },
          },
        })
      }
      if (b.action !== 'property') throw new Error('Desteklenmeyen işlem.')
      const row = await tx.property.findFirst({ where: { AND: [editScope, { id: String(b.id) }] } })
      if (!row || row.updatedAt.toISOString() !== b.version) throw new Error('İlan değişmiş veya erişim yok. Yenileyin.')
      const fields: Prisma.PropertyUpdateManyMutationInput = {}
      if (b.fields?.price !== undefined) {
        const n = Number(b.fields.price)
        if (!Number.isFinite(n) || n <= 0 || n > 1e12) throw new Error('Geçerli fiyat yazın.')
        fields.price = n
      }
      if (b.fields?.description !== undefined) {
        if (typeof b.fields.description !== 'string' || b.fields.description.length > 10000) throw new Error('Açıklama geçersiz.')
        fields.description = b.fields.description
      }
      if (b.fields?.status !== undefined) {
        if (!['Active', 'Passive'].includes(b.fields.status)) throw new Error('Durum geçersiz.')
        fields.status = b.fields.status
      }
      if (!Object.keys(fields).length) throw new Error('Değişiklik yok.')
      const before = Object.fromEntries(Object.keys(fields).map((k) => [k, row[k as keyof typeof row]]))
      const changed = await tx.property.updateMany({ where: { id: row.id, updatedAt: row.updatedAt }, data: fields })
      if (!changed.count) throw new Error('İlan değişti. Yenileyin.')
      const after = await tx.property.findUniqueOrThrow({ where: { id: row.id }, select: { updatedAt: true } })
      return tx.personnelActionLog.create({
        data: {
          userId: actor.id,
          action: 'ASSISTANT_PROPERTY_EDIT',
          entityType: 'PROPERTY',
          entityId: b.requestId,
          entityLabel: row.title,
          payload: json({ targetId: row.id, before, fields, version: after.updatedAt.toISOString() }),
        },
      })
    })
    return chatReply({ ok: true, id: result.id })
  } catch (e) {
    return chatReply({ error: e instanceof Error ? e.message : 'İşlem tamamlanamadı.' }, 400)
  }
}
