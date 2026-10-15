import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { allRecords, currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { DORMANT_DAYS, daysSince, hasActiveRequest, lastContact } from '@/lib/dormant-customers'
import { listTasks } from '@/lib/task-store'
import { talepSummary } from '@/lib/talep-summary'
import type { TalepItem } from '@/app/(admin)/customers/add/types/talep'

// Active-request customers nobody has contacted for N days (advisors: their own customers).
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const p = req.nextUrl.searchParams
  const days = DORMANT_DAYS.includes(Number(p.get('gun')) as (typeof DORMANT_DAYS)[number]) ? Number(p.get('gun')) : 30
  const onlyMine = !allRecords(member.role) || p.get('benim') === '1'
  const customers = await prisma.customer.findMany({
    where: withCustomerOffice(member, { OR: [{ durum: null }, { durum: { not: 'Pasif' } }], NOT: { talepler: { equals: [] } }, ...(onlyMine ? { advisorId: member.id } : {}) }),
    select: {
      id: true, adSoyad: true, telefon: true, createdAt: true, talepler: true, timeline: true,
      advisor: { select: { firstName: true, lastName: true } },
      meetings: { select: { occurredAt: true }, orderBy: { occurredAt: 'desc' }, take: 1 },
      propertyOffers: { select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  })
  const active = customers.filter((c) => hasActiveRequest(c.talepler))
  const ids = active.map((c) => c.id)
  const [selections, showings, tasks] = await Promise.all([
    prisma.crmSharedSelection.groupBy({ by: ['customerId'], where: { customerId: { in: ids } }, _max: { createdAt: true } }),
    prisma.showingCertificate.groupBy({ by: ['customerId'], where: { customerId: { in: ids } }, _max: { showingAt: true } }).catch(() => []),
    listTasks(),
  ])
  const sel = new Map(selections.map((s) => [s.customerId, s._max.createdAt]))
  const show = new Map(showings.map((s) => [s.customerId, s._max.showingAt]))
  const remindersBy = new Map<string, string[]>()
  const openReminder = new Set<string>()
  for (const t of tasks) {
    if (!t.customerId) continue
    remindersBy.set(t.customerId, [...(remindersBy.get(t.customerId) || []), t.createdAt])
    // A future open reminder means someone already plans to call.
    if (t.status !== 'DONE' && t.status !== 'ARCHIVED' && t.dueDate && Date.parse(t.dueDate) > Date.now()) openReminder.add(t.customerId)
  }
  const items = active
    .map((c) => {
      const last = lastContact({
        createdAt: c.createdAt,
        timeline: c.timeline,
        meetings: c.meetings.map((m) => m.occurredAt),
        selections: sel.get(c.id) ? [sel.get(c.id)!] : [],
        offers: c.propertyOffers.map((o) => o.createdAt),
        showings: show.get(c.id) ? [show.get(c.id)!] : [],
        reminders: remindersBy.get(c.id) || [],
      })
      const talep = (c.talepler as Array<Partial<TalepItem>>).find((t) => t && t.durum !== 'Pasif')
      return {
        id: c.id,
        name: c.adSoyad,
        phone: c.telefon,
        advisor: c.advisor ? [c.advisor.firstName, c.advisor.lastName].filter(Boolean).join(' ') : null,
        need: talep ? talepSummary(talep) : '',
        lastWhat: last.what,
        lastAt: new Date(last.at).toISOString(),
        days: daysSince(last.at),
        planned: openReminder.has(c.id),
      }
    })
    .filter((x) => x.days >= days)
    .sort((a, b) => b.days - a.days)
  return NextResponse.json({ days, onlyMine, canSeeAll: allRecords(member.role), total: items.length, items: items.slice(0, 300) })
}
