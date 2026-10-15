import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const customerId = String(searchParams.get('customerId') || '').trim()
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const items = await prisma.customerPropertyAccess.findMany({
      where: { ...(customerId ? { customerId } : {}), customer: customerOfficeWhere(member) },
      include: {
        customer: { select: { id: true, adSoyad: true, telefon: true } },
        property: { select: { id: true, title: true, city: true, district: true, status: true } },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 1000,
    })
    return NextResponse.json(items)
  } catch (error) {
    console.error('Customer property access GET error:', error)
    return NextResponse.json({ error: 'Erişim kayıtları getirilemedi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      customerId?: string
      propertyId?: string
      visibilityFlags?: unknown
    }
    const customerId = String(body.customerId || '').trim()
    const propertyId = String(body.propertyId || '').trim()
    if (!customerId || !propertyId) {
      return NextResponse.json({ error: 'Müşteri ve mülk zorunlu' }, { status: 400 })
    }

    const created = await prisma.customerPropertyAccess.upsert({
      where: { customerId_propertyId: { customerId, propertyId } },
      update: { visibilityFlags: body.visibilityFlags ?? {} },
      create: { customerId, propertyId, visibilityFlags: body.visibilityFlags ?? {} },
      include: {
        customer: { select: { id: true, adSoyad: true, telefon: true } },
        property: { select: { id: true, title: true, city: true, district: true, status: true } },
      },
    })

    await prisma.customerPortalAuditLog.create({
      data: {
        customerId,
        action: 'PROPERTY_ACCESS_UPSERTED',
        actor: 'admin',
        payload: { propertyId, visibilityFlags: body.visibilityFlags ?? {} },
      },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Customer property access POST error:', error)
    return NextResponse.json({ error: 'Erişim kaydı oluşturulamadı' }, { status: 500 })
  }
}
