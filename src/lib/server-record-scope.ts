import { getServerSession } from 'next-auth'
import { options } from '@/app/api/auth/[...nextauth]/options'
import { prisma } from './db'
import { allRecords, defaults } from './access-control'
export async function serverAccess() {
  const session = await getServerSession(options)
  const user = session?.user?.id
    ? await prisma.user.findFirst({ where: { id: session.user.id, isActive: true }, select: { id: true, role: true } })
    : null
  if (!user) return null
  const policy = await prisma.crmAccessPolicy.findUnique({ where: { id: 'office' } })
  const config = (policy?.data || {}) as { roleTemplates?: Record<string, string[]>; perUser?: Record<string, string[]> }
  return { ...user, permissions: config.perUser?.[user.id] ?? config.roleTemplates?.[user.role] ?? defaults[user.role] ?? [] }
}
export async function serverRecordScope() {
  const user = await serverAccess()
  return { id: user?.id || '__NO_ACCESS__', all: !!user && allRecords(user.role) }
}
