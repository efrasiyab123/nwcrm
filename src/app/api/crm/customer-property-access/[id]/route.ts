import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function DELETE(_: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params
    const current = await prisma.customerPropertyAccess.findUnique({
      where: { id },
      select: { id: true, customerId: true, propertyId: true },
    })
    if (!current) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    await prisma.customerPropertyAccess.delete({ where: { id } })
    await prisma.customerPortalAuditLog.create({
      data: {
        customerId: current.customerId,
        action: 'PROPERTY_ACCESS_DELETED',
        actor: 'admin',
        payload: { propertyId: current.propertyId },
      },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Customer property access DELETE error:', error)
    return NextResponse.json({ error: 'Erişim kaydı silinemedi' }, { status: 500 })
  }
}
