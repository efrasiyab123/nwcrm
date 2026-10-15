import { HQ_OFFICE_ID } from './office-scope'
import { prisma } from './db'
import { normalizedPhone } from './crm-workflow'
import { workflowSettings } from './crm-automation'
export async function ingestCrmLead(input: { name: string; phone: string; source: string; message: string; externalId: string }) {
  const phone = normalizedPhone(input.phone)
  if (phone.length < 10 || phone.length > 15 || !input.externalId || !input.name.trim()) throw new Error('Geçersiz başvuru')
  const settings = await workflowSettings()
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
      const key = `inbound:${input.source}:${input.externalId}`.slice(0, 500)
      if (await tx.crmAccessPolicy.findUnique({ where: { id: key } })) return { duplicate: true }
      const contacts = await tx.customer.findMany({ select: { id: true, telefon: true } })
      const found = contacts.find((c) => normalizedPhone(c.telefon) === phone)
      let customerId = found?.id
      if (!customerId) {
        const advisors = settings.autoAssign
          ? await tx.user.findMany({ where: { id: { in: settings.advisorIds }, isActive: true }, orderBy: { id: 'asc' }, select: { id: true } })
          : []
        const cursor = await tx.crmAccessPolicy.findUnique({ where: { id: 'lead-rotation' } })
        const index = Number((cursor?.data as { index?: number } | null)?.index || 0)
        const advisorId = advisors.length ? advisors[index % advisors.length].id : null
        if (advisorId)
          await tx.crmAccessPolicy.upsert({
            where: { id: 'lead-rotation' },
            create: { id: 'lead-rotation', data: { index: index + 1 } },
            update: { data: { index: index + 1 } },
          })
        const c = await tx.customer.create({
          data: {
            officeId: HQ_OFFICE_ID, // web leads arrive at headquarters, which can route them
            adSoyad: input.name.trim().slice(0, 200),
            telefon: phone,
            email: '',
            kaynak: input.source.slice(0, 100),
            advisorId,
            durum: 'Aktif',
          },
        })
        customerId = c.id
      }
      await tx.personnelActionLog.create({
        data: {
          action: 'INBOUND_CUSTOMER_MESSAGE',
          entityType: 'CUSTOMER',
          entityId: customerId,
          payload: { source: input.source, message: input.message.slice(0, 4000), externalId: input.externalId },
        },
      })
      await tx.crmAccessPolicy.create({ data: { id: key, data: { customerId } } })
      return { customerId, duplicate: false }
    },
    { timeout: 30000 },
  )
}
