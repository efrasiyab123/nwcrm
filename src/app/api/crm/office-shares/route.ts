import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { talepSummary } from '@/lib/talep-summary'
import type { TalepItem } from '@/app/(admin)/customers/add/types/talep'

// Share requests between offices: incoming (our customers, others asking) and outgoing.
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const ownCustomers = member.isHeadquarters ? { OR: [{ officeId: member.officeId }, { officeId: null }] } : { officeId: member.officeId }
  const [incoming, outgoing] = await Promise.all([
    prisma.customerOfficeShare.findMany({
      where: { customer: ownCustomers, ...(isAdmin(member.role) ? {} : { customer: { ...ownCustomers, advisorId: member.id } }) },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 200,
      select: {
        id: true, status: true, note: true, talepId: true, createdAt: true, decidedAt: true,
        office: { select: { name: true } },
        requestedBy: { select: { firstName: true, lastName: true, email: true } },
        customer: { select: { id: true, adSoyad: true, talepler: true } },
      },
    }),
    prisma.customerOfficeShare.findMany({
      where: { officeId: member.officeId },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true, status: true, note: true, talepId: true, createdAt: true, decidedAt: true, customerId: true,
        customer: { select: { office: { select: { name: true } }, talepler: true } },
      },
    }),
  ])
  const need = (talepler: unknown, id: string) => {
    const t = (Array.isArray(talepler) ? (talepler as Array<Partial<TalepItem>>) : []).find((x) => x?.id === id)
    return t ? talepSummary(t) : ''
  }
  const name = (u: { firstName: string | null; lastName: string | null; email: string }) => [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email
  return NextResponse.json({
    incoming: incoming.map((s) => ({
      id: s.id, status: s.status, note: s.note, createdAt: s.createdAt, decidedAt: s.decidedAt,
      office: s.office.name, requestedBy: name(s.requestedBy),
      customer: { id: s.customer.id, adSoyad: s.customer.adSoyad }, need: need(s.customer.talepler, s.talepId),
    })),
    // Before approval the requesting office sees only the need, never the customer's identity.
    outgoing: outgoing.map((s) => ({
      id: s.id, status: s.status, note: s.note, createdAt: s.createdAt, decidedAt: s.decidedAt,
      office: s.customer.office?.name || 'Merkez', need: need(s.customer.talepler, s.talepId),
      customerId: s.status === 'APPROVED' ? s.customerId : null,
    })),
  })
}
