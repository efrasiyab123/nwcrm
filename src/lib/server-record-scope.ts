import { getServerSession } from 'next-auth'
import { options } from '@/app/api/auth/[...nextauth]/options'
import { prisma } from './db'
import { defaults } from './access-control'
import { withSharedReadPermissions } from './shared-record-access'
import type { Prisma } from '@prisma/client'
import { customerOfficeWhere, officeContext, officeUserSelect } from './office-scope'
export async function serverAccess() {
  const session = await getServerSession(options)
  const user = session?.user?.id
    ? await prisma.user.findFirst({ where: { id: session.user.id, isActive: true }, select: { id: true, role: true, ...officeUserSelect } })
    : null
  if (!user) return null
  const policy = await prisma.crmAccessPolicy.findUnique({ where: { id: 'office' } })
  const config = (policy?.data || {}) as { roleTemplates?: Record<string, string[]>; perUser?: Record<string, string[]> }
  const { office, ...rest } = user
  return { ...rest, ...officeContext(user.role, office), permissions: withSharedReadPermissions(config.perUser?.[user.id] ?? config.roleTemplates?.[user.role] ?? defaults[user.role] ?? []) }
}
/** Read scope for listing/customer/owner pages only; never use for mutations. */
export async function serverRecordScope() {
  const user = await serverAccess()
  // Customers are limited to the member's office; listings stay network-wide.
  const customers: Prisma.CustomerWhereInput = user ? customerOfficeWhere(user) : { id: '__NO_ACCESS__' }
  return { id: user?.id || '__NO_ACCESS__', all: !!user, member: user, customers }
}
