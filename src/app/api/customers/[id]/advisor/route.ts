import { HQ_OFFICE_ID } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function member(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id || token?.sub
  return typeof id === 'string' ? prisma.user.findFirst({ where: { id, isActive: true }, select: { id: true } }) : null
}
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!(await member(req))) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const c = await prisma.customer.findUnique({ where: { id }, select: { advisorId: true, updatedAt: true } })
    return c ? NextResponse.json(c) : NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
  } catch (error) { console.error('Customer advisor GET', error); return NextResponse.json({ error: 'Danışman bilgisi yüklenemedi' }, { status: 500 }) }
}
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const actor = await member(req)
    if (!actor) return NextResponse.json({ error: 'Aktif üye oturumu gerekli' }, { status: 401 })
    const { id } = await params
    const body = await req.json().catch(() => null)
    if (!body || (body.advisorId !== null && (typeof body.advisorId !== 'string' || !body.advisorId)) ||
      typeof body.updatedAt !== 'string' || !Number.isFinite(Date.parse(body.updatedAt)))
      return NextResponse.json({ error: 'Geçerli üye ve kayıt sürümü gerekli' }, { status: 400 })
    const result = await prisma.$transaction(async tx => {
      const customer = await tx.customer.findUnique({ where: { id }, select: { advisorId: true, officeId: true } })
      if (!customer) return { status: 404, error: 'Müşteri bulunamadı' }
      // The advisor works in the customer's office (legacy customers without an office belong to headquarters).
      if (body.advisorId && !(await tx.user.findFirst({ where: { id: body.advisorId, isActive: true, ...(customer.officeId && customer.officeId !== HQ_OFFICE_ID ? { officeId: customer.officeId } : { OR: [{ officeId: HQ_OFFICE_ID }, { officeId: null }] }) } })))
        return { status: 400, error: 'Müşterinin ofisinden aktif bir üye seçin' }
      const updatedAt = new Date(Math.max(Date.now(), Date.parse(body.updatedAt) + 1))
      const updated = await tx.customer.updateMany({ where: { id, updatedAt: new Date(body.updatedAt) }, data: { advisorId: body.advisorId, updatedAt } })
      if (!updated.count) return { status: 409, error: 'Müşteri başka bir işlemde güncellendi. Güncel bilgiyi yükleyip tekrar deneyin.' }
      await tx.personnelActionLog.create({ data: { userId: actor.id, action: 'CUSTOMER_ADVISOR_CHANGED', entityType: 'CUSTOMER', entityId: id,
        payload: { previousAdvisorId: customer.advisorId, advisorId: body.advisorId } } })
      return { advisorId: body.advisorId as string | null, updatedAt }
    })
    return 'error' in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result)
  } catch (e) { console.error('Customer advisor update', e); return NextResponse.json({ error: 'Danışman kaydedilemedi' }, { status: 500 }) }
}
