import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin, defaults } from '@/lib/access-control'
import { prisma } from '@/lib/db'
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !isAdmin(member.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: 'office' } })
  const saved = (row?.data || {}) as { roleTemplates?: Record<string, string[]>; perUser?: Record<string, string[]> }
  return NextResponse.json({ ...row, data: { roleTemplates: { ...defaults, ...saved.roleTemplates }, perUser: saved.perUser || {} }, updatedAt: row?.updatedAt || null })
}
export async function PUT(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !isAdmin(member.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const body = await req.json()
  if (!body.data || !['roleTemplates','perUser'].every(key => body.data[key] && typeof body.data[key] === 'object' && !Array.isArray(body.data[key]) &&
    Object.values(body.data[key]).every(v => Array.isArray(v) && v.every(p => typeof p === 'string' && /^[a-zA-Z.*-]+$/.test(p))))) return NextResponse.json({ error: 'Geçersiz izin listesi' }, { status: 400 })
  try {
    const row = await prisma.$transaction(async tx => {
      const previous = await tx.crmAccessPolicy.findUnique({ where: { id: 'office' } })
      if ((previous?.updatedAt.toISOString() || null) !== body.updatedAt) throw new Error('CONFLICT')
      const result = await tx.crmAccessPolicy.upsert({ where: { id: 'office' }, create: { id: 'office', data: body.data }, update: { data: body.data } })
      await tx.personnelActionLog.create({ data: { userId: member.id, action: 'ACCESS_POLICY_UPDATED', entityType: 'ACCESS_POLICY', entityId: 'office', payload: { before: previous?.data ?? null, after: body.data } } })
      return result
    }, { isolationLevel: 'Serializable' })
    return NextResponse.json(row)
  } catch { return NextResponse.json({ error: 'İzinler değişmiş olabilir. Sayfayı yenileyip tekrar deneyin.' }, { status: 409 }) }
}
