import { NextRequest, NextResponse } from 'next/server'
import { hash } from 'bcryptjs'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { passwordProblem } from '@/lib/password-policy'

// Franchise offices. Everyone may read the list (for labels and share requests);
// only headquarters administrators open offices and appoint their managers.

export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const offices = await prisma.office.findMany({
    orderBy: [{ isHeadquarters: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      city: true,
      isHeadquarters: true,
      isActive: true,
      createdAt: true,
      _count: { select: { users: true, customers: true, properties: true } },
      users: { where: { isActive: true, role: { in: ['Admin', 'Broker', 'admin', 'broker'] } }, select: { id: true, firstName: true, lastName: true, email: true } },
    },
  })
  return NextResponse.json({
    canManage: member.networkAdmin,
    myOfficeId: member.officeId,
    offices: offices.map((o) => ({
      ...o,
      managers: o.users.map((u) => ({ id: u.id, name: [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email })),
      users: undefined,
      // Counts of other offices are visible only to headquarters.
      _count: member.networkAdmin || o.id === member.officeId ? o._count : undefined,
    })),
  })
}

type ManagerInput = { existingUserId?: string; firstName?: string; lastName?: string; email?: string; password?: string }

export async function POST(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member?.networkAdmin) return NextResponse.json({ error: 'Ofis açmak için genel merkez yöneticisi olmalısınız' }, { status: 403 })
  const body = (await req.json().catch(() => ({}))) as { name?: unknown; city?: unknown; manager?: ManagerInput }
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
  const city = typeof body.city === 'string' ? body.city.trim().slice(0, 100) : ''
  if (!name) return NextResponse.json({ error: 'Ofis adı girin' }, { status: 400 })
  if (await prisma.office.count({ where: { name: { equals: name, mode: 'insensitive' } } })) return NextResponse.json({ error: 'Bu adla bir ofis var' }, { status: 409 })
  const m = body.manager || {}
  const existingUserId = typeof m.existingUserId === 'string' && m.existingUserId ? m.existingUserId : null
  const newManager = !existingUserId && typeof m.email === 'string' && m.email.trim()
  if (newManager) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email!.trim())) return NextResponse.json({ error: 'Yetkili için geçerli e-posta girin' }, { status: 400 })
    if (!m.firstName?.trim()) return NextResponse.json({ error: 'Yetkilinin adını girin' }, { status: 400 })
    const problem = passwordProblem(m.password || '')
    if (problem) return NextResponse.json({ error: `Yetkili şifresi: ${problem}` }, { status: 400 })
    if (await prisma.user.count({ where: { email: m.email!.trim().toLowerCase() } })) return NextResponse.json({ error: 'Bu e-posta ile kayıtlı bir kullanıcı var; "mevcut personel" seçeneğini kullanın' }, { status: 409 })
  }
  if (existingUserId === member.id) return NextResponse.json({ error: 'Kendinizi başka ofise taşıyamazsınız' }, { status: 400 })
  const office = await prisma.$transaction(async (tx) => {
    const created = await tx.office.create({ data: { name, city } })
    let managerId: string | null = null
    if (existingUserId) {
      const moved = await tx.user.update({ where: { id: existingUserId }, data: { officeId: created.id, role: 'Broker', isActive: true }, select: { id: true } })
      managerId = moved.id
    } else if (newManager) {
      const user = await tx.user.create({
        data: {
          email: m.email!.trim().toLowerCase(),
          firstName: m.firstName!.trim().slice(0, 100),
          lastName: m.lastName?.trim().slice(0, 100) || null,
          role: 'Broker',
          isActive: true,
          officeId: created.id,
          passwordHash: await hash(m.password!, 12),
        },
        select: { id: true },
      })
      managerId = user.id
    }
    await tx.personnelActionLog.create({
      data: { userId: member.id, action: 'OFFICE_CREATED', entityType: 'OFFICE', entityId: created.id, entityLabel: name, payload: { city, managerId } },
    })
    return created
  })
  return NextResponse.json({ office }, { status: 201 })
}
