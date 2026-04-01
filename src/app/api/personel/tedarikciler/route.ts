import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const status = String(searchParams.get('status') || '').trim()
    const city = String(searchParams.get('city') || '').trim()
    const district = String(searchParams.get('district') || '').trim()

    const [suppliers, dispatches] = await Promise.all([
      prisma.cashCari.findMany({
        where: { type: 'Tedarikci' },
        orderBy: { name: 'asc' },
        take: 1000,
      }),
      prisma.supplierDispatch.findMany({
        where: {
          ...(status ? { status } : {}),
          ...(city ? { city } : {}),
          ...(district ? { district } : {}),
        },
        include: {
          supplierCari: { select: { id: true, name: true, phone: true, email: true, specialties: true, score: true, isActiveWorker: true } },
          property: { select: { id: true, title: true, city: true, district: true } },
          media: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
    ])

    return NextResponse.json({ suppliers, dispatches })
  } catch (error) {
    console.error('Supplier dispatch GET error:', error)
    return NextResponse.json({ error: 'Usta kayıtları getirilemedi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      supplierCariId?: string
      propertyId?: string
      city?: string
      district?: string
      complaintTitle?: string
      complaintDetail?: string
      requestedAmount?: number | null
      currency?: string
      status?: string
      sentAt?: string | null
      note?: string
      media?: Array<{ fileUrl?: string; fileName?: string }>
    }

    const supplierCariId = String(body.supplierCariId || '').trim()
    const complaintTitle = String(body.complaintTitle || '').trim()
    if (!supplierCariId || !complaintTitle) {
      return NextResponse.json({ error: 'Usta ve iş başlığı zorunlu' }, { status: 400 })
    }

    const created = await prisma.supplierDispatch.create({
      data: {
        supplierCariId,
        propertyId: body.propertyId ? String(body.propertyId) : null,
        city: body.city?.trim() || null,
        district: body.district?.trim() || null,
        complaintTitle,
        complaintDetail: body.complaintDetail?.trim() || null,
        requestedAmount: body.requestedAmount != null ? Number(body.requestedAmount) : null,
        currency: body.currency || 'TRY',
        status: body.status || 'PENDING',
        sentAt: body.sentAt ? new Date(body.sentAt) : null,
        note: body.note?.trim() || null,
        media: Array.isArray(body.media)
          ? {
              create: body.media
                .filter((m) => m.fileUrl && String(m.fileUrl).trim())
                .map((m) => ({ fileUrl: String(m.fileUrl), fileName: m.fileName?.trim() || null })),
            }
          : undefined,
      },
      include: {
        supplierCari: { select: { id: true, name: true, phone: true, email: true, specialties: true, score: true, isActiveWorker: true } },
        property: { select: { id: true, title: true, city: true, district: true } },
        media: true,
      },
    })

    await logPersonnelAction(req, {
      action: 'SUPPLIER_DISPATCH_CREATED',
      entityType: 'SUPPLIER_DISPATCH',
      entityId: created.id,
      entityLabel: created.complaintTitle,
      payload: { supplierCariId, propertyId: created.propertyId, status: created.status },
    })

    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Supplier dispatch POST error:', error)
    return NextResponse.json({ error: 'Usta sevk kaydı oluşturulamadı' }, { status: 500 })
  }
}
