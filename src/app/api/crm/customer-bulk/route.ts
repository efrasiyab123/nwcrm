import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { allRecords, currentAccess } from '@/lib/access-control'
import type { Prisma } from '@prisma/client'
import { userOfficeWhere, type OfficeContext } from '@/lib/office-scope'

/**
 * Bulk work stays inside the member's own office, even for headquarters administrators:
 * advisors are picked from that office, so customers must come from it too.
 */
const ownOffice = (member: Pick<OfficeContext, 'officeId' | 'isHeadquarters'>, where: Prisma.CustomerWhereInput): Prisma.CustomerWhereInput => ({
  AND: [where, member.isHeadquarters ? { OR: [{ officeId: member.officeId }, { officeId: null }] } : { officeId: member.officeId }],
})
import { BULK_FILTERS, bulkFilterWhere, distribute } from '@/lib/customer-bulk'

const PAGE = 100
const MAX_BULK = 10000

/** Customers matching a cleanup filter, within the member's office. */
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !allRecords(member.role)) return NextResponse.json({ error: 'Toplu işlem için yönetici yetkisi gerekli' }, { status: 403 })
  const p = req.nextUrl.searchParams
  const filter = p.get('filtre') || 'danismansiz'
  const where = ownOffice(member, bulkFilterWhere(filter, p.get('q') || '', p.get('danisman') || ''))
  const page = Math.max(1, Number(p.get('sayfa')) || 1)
  const [total, items, advisors, counts] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: { id: true, adSoyad: true, telefon: true, firmaAdi: true, kaynak: true, createdAt: true, advisor: { select: { firstName: true, lastName: true, email: true } } },
    }),
    prisma.user.findMany({ where: { AND: [userOfficeWhere({ ...member, networkAdmin: false }), { isActive: true }] }, select: { id: true, firstName: true, lastName: true, email: true }, orderBy: { firstName: 'asc' } }),
    Promise.all(Object.keys(BULK_FILTERS).map(async (k) => [k, await prisma.customer.count({ where: ownOffice(member, bulkFilterWhere(k)) })] as const)),
  ])
  const name = (u: { firstName: string | null; lastName: string | null; email: string }) => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email
  return NextResponse.json({
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    counts: Object.fromEntries(counts),
    advisors: advisors.map((u) => ({ id: u.id, name: name(u) })),
    items: items.map((c) => ({ ...c, advisor: c.advisor ? name(c.advisor) : null })),
  })
}

type Body = { action?: unknown; ids?: unknown; filter?: unknown; q?: unknown; advisorIds?: unknown }

/** assign / distribute / deactivate, either for picked ids or for everything matching a filter. */
export async function POST(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !allRecords(member.role)) return NextResponse.json({ error: 'Toplu işlem için yönetici yetkisi gerekli' }, { status: 403 })
  const body = ((await req.json().catch(() => null)) || {}) as Body
  const action = body.action
  if (action !== 'assign' && action !== 'distribute' && action !== 'deactivate') return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
  const picked = Array.isArray(body.ids) ? body.ids.filter((x): x is string => typeof x === 'string').slice(0, MAX_BULK) : null
  const filter = typeof body.filter === 'string' && body.filter in BULK_FILTERS ? body.filter : null
  if (!picked?.length && !filter) return NextResponse.json({ error: 'Müşteri seçin' }, { status: 400 })
  // The office rule is applied to picked ids too, so other offices' customers are never touched.
  const where = ownOffice(member, picked?.length ? { id: { in: picked } } : bulkFilterWhere(filter!, typeof body.q === 'string' ? body.q : ''))
  const ids = (await prisma.customer.findMany({ where, select: { id: true }, orderBy: { createdAt: 'asc' }, take: MAX_BULK })).map((c) => c.id)
  if (!ids.length) return NextResponse.json({ error: 'Seçime uyan müşteri yok' }, { status: 400 })

  let advisorIds: string[] = []
  if (action !== 'deactivate') {
    advisorIds = Array.isArray(body.advisorIds) ? [...new Set(body.advisorIds.filter((x): x is string => typeof x === 'string'))] : []
    if (!advisorIds.length || (action === 'assign' && advisorIds.length !== 1)) return NextResponse.json({ error: action === 'assign' ? 'Bir danışman seçin' : 'En az bir danışman seçin' }, { status: 400 })
    const valid = await prisma.user.count({ where: { AND: [userOfficeWhere({ ...member, networkAdmin: false }), { id: { in: advisorIds }, isActive: true }] } })
    if (valid !== advisorIds.length) return NextResponse.json({ error: 'Danışmanlar ofisinizin aktif personeli olmalı' }, { status: 400 })
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const summary: Record<string, number> = {}
      if (action === 'deactivate') {
        summary.pasif = (await tx.customer.updateMany({ where: { id: { in: ids } }, data: { durum: 'Pasif' } })).count
      } else {
        for (const [advisorId, list] of distribute(ids, advisorIds)) {
          if (list.length) summary[advisorId] = (await tx.customer.updateMany({ where: { id: { in: list } }, data: { advisorId } })).count
        }
      }
      await tx.personnelActionLog.create({
        data: { userId: member.id, action: 'CUSTOMER_BULK_UPDATED', entityType: 'CUSTOMER', entityLabel: `${ids.length} müşteri`, payload: { action, filter, count: ids.length, summary } },
      })
      return summary
    },
    { timeout: 60000 },
  )
  return NextResponse.json({ count: ids.length, summary: result })
}
