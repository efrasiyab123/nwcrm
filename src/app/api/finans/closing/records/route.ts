import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Kapanış kayıtları (dönem/tarih filtreli). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const periodId = searchParams.get('periodId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')

    const where: { periodId?: string; closingDate?: { gte?: Date; lte?: Date } } = {}
    if (periodId) where.periodId = periodId
    if (from || to) {
      where.closingDate = {}
      if (from) where.closingDate.gte = new Date(from)
      if (to) {
        const d = new Date(to)
        d.setDate(d.getDate() + 1)
        where.closingDate.lte = d
      }
    }

    const records = await prisma.closingRecord.findMany({
      where,
      orderBy: { closingDate: 'desc' },
      include: {
        period: { select: { id: true, year: true, month: true, status: true } },
        property: { select: { id: true, title: true } },
        persons: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } },
      },
    })
    const serialized = records.map((r) => ({
      ...r,
      saleAmount: Number(r.saleAmount),
      commissionAmount: Number(r.commissionAmount),
      netCommissionAmount: r.netCommissionAmount != null ? Number(r.netCommissionAmount) : null,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Closing records GET error:', error)
    return NextResponse.json({ error: 'Kapanış kayıtları alınamadı' }, { status: 500 })
  }
}

/** Yeni kapanış kaydı (manuel veya entegrasyon). */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      periodId,
      sourceType,
      sourceId,
      propertyId,
      saleAmount,
      commissionAmount,
      netCommissionAmount,
      closingDate,
      description,
      persons,
    } = body as {
      periodId?: string
      sourceType?: string
      sourceId?: string
      propertyId?: string
      saleAmount?: number
      commissionAmount?: number
      netCommissionAmount?: number
      closingDate?: string
      description?: string
      persons?: { userId: string; sharePercent?: number; roleInDeal?: string }[]
    }

    if (!sourceType || !closingDate)
      return NextResponse.json({ error: 'sourceType ve closingDate zorunludur' }, { status: 400 })
    const validSource = ['CONTRACT_SIGNED', 'SALE_DONE', 'COLLECTION', 'JOB_DELIVERED']
    if (!validSource.includes(sourceType))
      return NextResponse.json({ error: 'Geçersiz sourceType' }, { status: 400 })

    const sale = saleAmount != null ? saleAmount : 0
    const comm = commissionAmount != null ? commissionAmount : 0
    const netComm = netCommissionAmount != null ? netCommissionAmount : null
    const date = new Date(closingDate)
    const personList = Array.isArray(persons) && persons.length > 0
      ? persons
      : [{ userId: (body as { userId?: string }).userId, sharePercent: 100, roleInDeal: null }].filter((p) => p.userId)

    if (personList.some(p => !p.userId)) return NextResponse.json({ error: 'Geçersiz personel' }, { status: 400 })
    if (personList.length === 0) return NextResponse.json({ error: 'En az bir personel (userId) gerekli' }, { status: 400 })

    const record = await prisma.closingRecord.create({
      data: {
        periodId: periodId || null,
        sourceType,
        sourceId: sourceId || null,
        propertyId: propertyId || null,
        saleAmount: sale,
        commissionAmount: comm,
        netCommissionAmount: netComm,
        closingDate: date,
        description: description || null,
        persons: {
          create: personList.map((p) => ({
            userId: p.userId!,
            sharePercent: p.sharePercent != null ? p.sharePercent : 100,
            roleInDeal: p.roleInDeal ?? null,
          })),
        },
      },
      include: {
        period: { select: { id: true, year: true, month: true } },
        persons: { include: { user: { select: { id: true, firstName: true, lastName: true } } } },
      },
    })
    return NextResponse.json({
      ...record,
      saleAmount: Number(record.saleAmount),
      commissionAmount: Number(record.commissionAmount),
      netCommissionAmount: record.netCommissionAmount != null ? Number(record.netCommissionAmount) : null,
    }, { status: 201 })
  } catch (error) {
    console.error('Closing records POST error:', error)
    return NextResponse.json({ error: 'Kapanış kaydı oluşturulamadı' }, { status: 500 })
  }
}
