import type { Prisma } from '@prisma/client'

// Franchise rules on one shared database:
// - Customers belong to an office. Members see their office's customers and those another
//   office explicitly shared with them; headquarters administrators see every office.
// - Listings are visible network-wide; only the owning office changes them.
// - An office's Admin/Broker manages that office's staff, never another office's.

export const HQ_OFFICE_ID = 'office-hq'

export type OfficeContext = { officeId: string; officeName: string; isHeadquarters: boolean; networkAdmin: boolean }

const ADMIN_ROLES = ['admin', 'superadmin', 'broker']
const isAdminRole = (role: string) => ADMIN_ROLES.includes(role.toLowerCase())

/** Users created before offices existed belong to headquarters. */
export function officeContext(role: string, office: { id: string; name: string; isHeadquarters: boolean } | null): OfficeContext {
  const officeId = office?.id ?? HQ_OFFICE_ID
  const isHeadquarters = office ? office.isHeadquarters : true
  return { officeId, officeName: office?.name ?? 'Merkez', isHeadquarters, networkAdmin: isHeadquarters && isAdminRole(role) }
}

export const officeUserSelect = { office: { select: { id: true, name: true, isHeadquarters: true } } } as const

type Member = { officeId: string; isHeadquarters: boolean; networkAdmin: boolean }

/** Customers this member may see: own office (legacy rows without an office count as HQ) plus approved shares. */
export function customerOfficeWhere(member: Member): Prisma.CustomerWhereInput {
  if (member.networkAdmin) return {}
  return {
    OR: [
      { officeId: member.officeId },
      ...(member.isHeadquarters ? [{ officeId: null }] : []),
      { officeShares: { some: { officeId: member.officeId, status: 'APPROVED' } } },
    ],
  }
}

/** Adds the office rule to an existing customer filter without disturbing its own OR clauses. */
export function withCustomerOffice(member: Member, where: Prisma.CustomerWhereInput = {}): Prisma.CustomerWhereInput {
  const office = customerOfficeWhere(member)
  if (!Object.keys(office).length) return where
  if (!Object.keys(where).length) return office
  return { AND: [where, office] }
}

/** Staff an office manager may see and manage. */
export function userOfficeWhere(member: Member): Prisma.UserWhereInput {
  if (member.networkAdmin) return {}
  return member.isHeadquarters ? { OR: [{ officeId: member.officeId }, { officeId: null }] } : { officeId: member.officeId }
}

/** Whether a listing may be changed by this member's office. */
export function ownsOfficeRecord(member: Member, recordOfficeId: string | null | undefined) {
  if (member.networkAdmin) return true
  return (recordOfficeId ?? HQ_OFFICE_ID) === member.officeId
}

const PRIVATE_LISTING_FIELDS = ['ownerName', 'ownerPhone', 'ownerEmail', 'ownerCustomerId', 'legalNotes', 'financialNote', 'agentComment'] as const

/**
 * Listings are visible network-wide, but the owner's contact details, legal/financial notes,
 * the agent's private comment and attached documents stay with the owning office.
 */
export function maskForeignListing<T extends Record<string, unknown> & { officeId?: string | null }>(member: Member, listing: T): T {
  if (ownsOfficeRecord(member, listing.officeId)) return listing
  const copy: Record<string, unknown> = { ...listing, foreignOffice: true }
  for (const key of PRIVATE_LISTING_FIELDS) if (key in copy) copy[key] = null
  if (Array.isArray(copy.documents)) copy.documents = []
  return copy as T
}
