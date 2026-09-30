import { currentAccess, allRecords } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { FieldInspectionStatus } from '@prisma/client'

const includeList = {
  property: {
    select: {
      id: true,
      title: true,
      city: true,
      district: true,
      neighborhood: true,
      address: true,
      status: true,
      deletedAt: true,
    },
  },
  rooms: { orderBy: { order: 'asc' as const } },
  alerts: true,
  media: { take: 5 },
}

export async function GET(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status') as FieldInspectionStatus | null
    const assignedTo = searchParams.get('assignedTo')

    const where: Record<string, unknown> = allRecords(actor.role) ? {} : { OR: [{ assignedTo: actor.id }, { requestedBy: actor.id }] }
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (assignedTo) where.assignedTo = assignedTo

    const list = await prisma.fieldInspection.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 200,
      include: includeList,
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('Field inspections GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = await req.json()
    const { propertyId, requestedBy } = body as { propertyId?: string; requestedBy?: string }

    if (!propertyId || typeof propertyId !== 'string') {
      return NextResponse.json({ error: 'İlan (propertyId) zorunlu' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: propertyId } })
    if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })

    const existing = await prisma.fieldInspection.findFirst({
      where: { propertyId },
      orderBy: { createdAt: 'desc' },
    })
    if (existing && existing.status !== 'NOT_REQUESTED' && existing.status !== 'REJECTED') {
      return NextResponse.json(
        { error: 'Bu ilan için zaten açılmış bir saha kontrolü var' },
        { status: 400 }
      )
    }

    const created = await prisma.fieldInspection.create({
      data: {
        propertyId,
        status: 'REQUESTED',
        requestedBy: actor.id,
      },
      include: includeList,
    })
    return NextResponse.json({ success: true, record: created }, { status: 201 })
  } catch (error) {
    console.error('Field inspection POST error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
