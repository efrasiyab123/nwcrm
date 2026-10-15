import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'

// Rename or close an office. Closing keeps its records but blocks its staff from signing in.
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member?.networkAdmin) return NextResponse.json({ error: 'Genel merkez yöneticisi olmalısınız' }, { status: 403 })
  const { id } = await params
  const office = await prisma.office.findUnique({ where: { id }, select: { id: true, isHeadquarters: true, name: true } })
  if (!office) return NextResponse.json({ error: 'Ofis bulunamadı' }, { status: 404 })
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; city?: unknown; isActive?: unknown }
  const data: { name?: string; city?: string; isActive?: boolean } = {}
  if (typeof body.name === 'string' && body.name.trim()) data.name = body.name.trim().slice(0, 100)
  if (typeof body.city === 'string') data.city = body.city.trim().slice(0, 100)
  if (typeof body.isActive === 'boolean') {
    if (office.isHeadquarters && !body.isActive) return NextResponse.json({ error: 'Genel merkez kapatılamaz' }, { status: 400 })
    data.isActive = body.isActive
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: 'Değişiklik yok' }, { status: 400 })
  if (data.name && (await prisma.office.count({ where: { id: { not: id }, name: { equals: data.name, mode: 'insensitive' } } })))
    return NextResponse.json({ error: 'Bu adla bir ofis var' }, { status: 409 })
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.office.update({ where: { id }, data })
    if (data.isActive === false) await tx.user.updateMany({ where: { officeId: id }, data: { isActive: false } })
    await tx.personnelActionLog.create({
      data: { userId: member.id, action: 'OFFICE_UPDATED', entityType: 'OFFICE', entityId: id, entityLabel: row.name, payload: data },
    })
    return row
  })
  return NextResponse.json({ office: updated })
}
