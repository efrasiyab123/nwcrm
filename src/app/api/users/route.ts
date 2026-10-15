import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { passwordProblem } from '@/lib/password-policy'
import { hash } from 'bcryptjs'
import { userOfficeWhere } from '@/lib/office-scope'

/** Personel atama dropdown için kullanıcı listesi (id, email, ad soyad) */
export async function GET(req: NextRequest) {
  if (!(await getToken({ req, secret: process.env.NEXTAUTH_SECRET }))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    // Each office sees its own staff; headquarters administrators see every office.
    const users = await prisma.user.findMany({
      where: userOfficeWhere(member),
      select: {
        officeId: true,
        office: { select: { name: true } },
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        role: true,
        isActive: true,
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { email: 'asc' }],
    })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Users list error:', error)
    return NextResponse.json({ error: 'Kullanıcı listesi alınamadı' }, { status: 500 })
  }
}

/** Office managers add staff directly to their own office (no headquarters approval). */
export async function POST(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member || !isAdmin(member.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const body = (await req.json().catch(() => ({}))) as { email?: unknown; firstName?: unknown; lastName?: unknown; role?: unknown; password?: unknown; officeId?: unknown }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim().slice(0, 100) : ''
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim().slice(0, 100) : ''
  const role = typeof body.role === 'string' && body.role.trim() ? body.role.trim().slice(0, 50) : 'Danisman'
  const password = typeof body.password === 'string' ? body.password : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Geçerli bir e-posta girin' }, { status: 400 })
  if (!firstName) return NextResponse.json({ error: 'Ad girin' }, { status: 400 })
  const problem = passwordProblem(password)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (role.toLowerCase() === 'superadmin') return NextResponse.json({ error: 'Bu rol verilemez' }, { status: 403 })
  const officeId = member.networkAdmin && typeof body.officeId === 'string' && body.officeId ? body.officeId : member.officeId
  if (!(await prisma.office.count({ where: { id: officeId, isActive: true } }))) return NextResponse.json({ error: 'Ofis bulunamadı' }, { status: 400 })
  if (await prisma.user.count({ where: { email } })) return NextResponse.json({ error: 'Bu e-posta ile kayıtlı bir kullanıcı var' }, { status: 409 })
  const user = await prisma.user.create({
    data: { email, firstName, lastName: lastName || null, role, officeId, isActive: true, passwordHash: await hash(password, 12) },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true, officeId: true },
  })
  await prisma.personnelActionLog.create({
    data: { userId: member.id, action: 'USER_CREATED', entityType: 'USER', entityId: user.id, entityLabel: email, payload: { officeId, role } },
  })
  return NextResponse.json({ user }, { status: 201 })
}
