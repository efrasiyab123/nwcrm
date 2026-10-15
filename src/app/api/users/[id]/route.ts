import { currentAccess, isAdmin } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { passwordProblem } from '@/lib/password-policy'
import { hash } from 'bcryptjs'
import { userOfficeWhere } from '@/lib/office-scope'

/** Office managers manage only their own office's staff. */
const managedUser = (actor: Parameters<typeof userOfficeWhere>[0], id: string) => prisma.user.findFirst({ where: { AND: [{ id }, userOfficeWhere(actor)] }, select: { id: true } })

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await currentAccess(req)
    if (!actor || !isAdmin(actor.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli" }, { status: 403 })
    const { id } = await params
    if (!(await managedUser(actor, id))) return NextResponse.json({ error: 'Bu personel başka bir ofise ait' }, { status: 403 })
    const body = (await req.json().catch(() => ({}))) as { role?: string; isActive?: boolean; newPassword?: string; officeId?: string }
    if (id === actor.id && (body.isActive === false || body.role && !isAdmin(body.role))) return NextResponse.json({ error: "Kendi yönetici yetkinizi kaldıramazsınız" }, { status: 400 })
    const data: { role?: string; isActive?: boolean; passwordHash?: string; officeId?: string } = {}
    // Moving staff between offices is a headquarters decision.
    if (typeof body.officeId === 'string' && body.officeId) {
      if (!actor.networkAdmin) return NextResponse.json({ error: 'Personeli başka ofise yalnızca genel merkez taşıyabilir' }, { status: 403 })
      if (!(await prisma.office.count({ where: { id: body.officeId, isActive: true } }))) return NextResponse.json({ error: 'Ofis bulunamadı' }, { status: 400 })
      data.officeId = body.officeId
    }
    if (typeof body.role === 'string' && body.role.trim()) data.role = body.role.trim()
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (typeof body.newPassword === 'string' && body.newPassword.trim()) {
      const plain = body.newPassword.trim()
      const problem = passwordProblem(plain)
      if (problem) {
        return NextResponse.json({ error: problem }, { status: 400 })
      }
      data.passwordHash = await hash(plain, 12)
    }
    if (!Object.keys(data).length) {
      return NextResponse.json({ error: 'Guncellenecek alan yok' }, { status: 400 })
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true, officeId: true },
    })

    return NextResponse.json({ success: true, user })
  } catch (error) {
    console.error('User patch error:', error)
    return NextResponse.json({ error: 'Kullanici guncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await currentAccess(req)
    if (!actor || !isAdmin(actor.role)) return NextResponse.json({ error: "Yönetici yetkisi gerekli" }, { status: 403 })
    if ((await params).id === actor.id) return NextResponse.json({ error: "Kendi hesabınızı silemezsiniz" }, { status: 400 })
    const { id } = await params
    if (!(await managedUser(actor, id))) return NextResponse.json({ error: 'Bu personel başka bir ofise ait' }, { status: 403 })
    if (await prisma.crmDeal.count({ where: { OR: [{advisorId:id},{closedById:id},{createdById:id}] } }) || await prisma.property.count({where:{OR:[{uploadedById:id},{portfolioAdvisorId:id}]}})) return NextResponse.json({error:'Personelin satış/portföy geçmişi var. Silmek yerine pasife alın.'},{status:409})
    await prisma.user.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('User delete error:', error)
    const message = error instanceof Error ? error.message.toLowerCase() : ''
    if (message.includes('foreign key')) {
      return NextResponse.json({ error: 'Kullanıcı ilişkili kayıtlara sahip. Önce ilişkileri temizleyin.' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Kullanici silinemedi' }, { status: 500 })
  }
}
