import { prisma } from './db'
import { customerFollowUpStatus, followUpScope, type CustomerFollowUpState } from './crm-customer-followup-rules'
import { withCustomerOffice, type OfficeContext } from './office-scope'

export const followUpKey = (customerId: string) => `customer-followup:${customerId}`

export async function listCustomerFollowUps(actor: { id: string; role: string } & Pick<OfficeContext, 'officeId' | 'isHeadquarters' | 'networkAdmin'>, customerId?: string) {
  const now = new Date()
  const customers = await prisma.customer.findMany({
    where: withCustomerOffice(actor, { ...followUpScope(actor), ...(customerId ? { id: customerId } : {}) }),
    select: {
      id: true,
      adSoyad: true,
      createdAt: true,
      advisorId: true,
      advisor: { select: { firstName: true, lastName: true, email: true } },
      meetings: { where: { occurredAt: { lte: now } }, orderBy: { occurredAt: 'desc' }, take: 1, select: { occurredAt: true, notes: true } },
    },
  })
  if (!customers.length) return []
  const ids = customers.map((c) => c.id)
  const [states, selections] = await Promise.all([
    prisma.crmAccessPolicy.findMany({ where: { id: { in: ids.map(followUpKey) } } }),
    prisma.crmSharedSelection.groupBy({ by: ['customerId'], where: { customerId: { in: ids } }, _max: { createdAt: true } }),
  ])
  const stateById = new Map(states.map((s) => [s.id, s]))
  const selectionById = new Map(selections.map((s) => [s.customerId, s._max.createdAt]))
  return customers
    .map((c) => {
      const meeting = c.meetings[0]
      const selectionAt = selectionById.get(c.id)
      let activityAt = c.createdAt
      let activity = 'Müşteri kaydı oluşturuldu'
      if (meeting && meeting.occurredAt > activityAt) {
        activityAt = meeting.occurredAt
        activity = 'Son görüşme'
      }
      if (selectionAt && selectionAt > activityAt) {
        activityAt = selectionAt
        activity = 'Mülk seçkisi sunuldu'
      }
      const saved = stateById.get(followUpKey(c.id))
      return {
        id: c.id,
        name: c.adSoyad,
        advisorId: c.advisorId,
        advisorName: c.advisor ? [c.advisor.firstName, c.advisor.lastName].filter(Boolean).join(' ') || c.advisor.email : 'Danışman atanmamış',
        activity,
        activityAt: activityAt.toISOString(),
        version: saved?.updatedAt.toISOString() ?? null,
        ...customerFollowUpStatus(activityAt.toISOString(), (saved?.data || {}) as CustomerFollowUpState, now),
      }
    })
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
}
