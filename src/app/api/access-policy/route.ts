import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin, defaults } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { userOfficeWhere } from '@/lib/office-scope'

type Policy = { roleTemplates: Record<string, string[]>; perUser: Record<string, string[]> }

/** A manager may grant only permissions they hold themselves. */
const covers = (held: string[], wanted: string) =>
  held.some((p) => p === '*' || p === wanted || (p.endsWith('.*') && wanted.startsWith(p.slice(0, -1))))

const officeUserIds = async (member: NonNullable<Awaited<ReturnType<typeof currentAccess>>>) =>
  new Set((await prisma.user.findMany({ where: userOfficeWhere(member), select: { id: true } })).map((u) => u.id))

export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !isAdmin(member.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: 'office' } })
  const saved = (row?.data || {}) as Partial<Policy>
  const ids = member.networkAdmin ? null : await officeUserIds(member)
  const perUser = Object.fromEntries(Object.entries(saved.perUser || {}).filter(([id]) => !ids || ids.has(id)))
  return NextResponse.json({
    ...row,
    data: { roleTemplates: { ...defaults, ...saved.roleTemplates }, perUser },
    // Role templates apply to every office, so only headquarters edits them.
    canEditRoles: member.networkAdmin,
    grantable: member.networkAdmin ? ['*'] : member.permissions,
    updatedAt: row?.updatedAt || null,
  })
}

export async function PUT(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !isAdmin(member.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const body = await req.json()
  if (!body.data || !['roleTemplates','perUser'].every(key => body.data[key] && typeof body.data[key] === 'object' && !Array.isArray(body.data[key]) &&
    Object.values(body.data[key]).every(v => Array.isArray(v) && v.every(p => typeof p === 'string' && /^[a-zA-Z.*-]+$/.test(p))))) return NextResponse.json({ error: 'Geçersiz izin listesi' }, { status: 400 })
  const ids = member.networkAdmin ? null : await officeUserIds(member)
  try {
    const row = await prisma.$transaction(async tx => {
      const previous = await tx.crmAccessPolicy.findUnique({ where: { id: 'office' } })
      if ((previous?.updatedAt.toISOString() || null) !== body.updatedAt) throw new Error('CONFLICT')
      let next: Policy = body.data
      if (ids) {
        // Office managers change only their own staff's personal permissions, within their own rights.
        const saved = (previous?.data || {}) as Partial<Policy>
        const perUser = { ...(saved.perUser || {}) }
        for (const id of ids) {
          const wanted = (body.data as Policy).perUser[id]
          if (!wanted) delete perUser[id]
          else {
            const extra = wanted.filter((p) => !covers(member.permissions, p) && !(saved.perUser?.[id] || []).includes(p))
            if (extra.length) throw new Error(`EXCEEDS:${extra.join(', ')}`)
            perUser[id] = wanted
          }
        }
        next = { roleTemplates: saved.roleTemplates || {}, perUser }
      }
      const result = await tx.crmAccessPolicy.upsert({ where: { id: 'office' }, create: { id: 'office', data: next }, update: { data: next } })
      await tx.personnelActionLog.create({ data: { userId: member.id, action: 'ACCESS_POLICY_UPDATED', entityType: 'ACCESS_POLICY', entityId: 'office', payload: { before: previous?.data ?? null, after: next, officeId: member.officeId } } })
      return result
    }, { isolationLevel: 'Serializable' })
    return NextResponse.json(row)
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('EXCEEDS:'))
      return NextResponse.json({ error: `Kendinizde olmayan yetkiyi veremezsiniz: ${e.message.slice(8)}` }, { status: 403 })
    return NextResponse.json({ error: 'İzinler değişmiş olabilir. Sayfayı yenileyip tekrar deneyin.' }, { status: 409 })
  }
}
