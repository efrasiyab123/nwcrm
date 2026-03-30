import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'TAPU_BEKLENIYOR', 'TAPU_GERCEKLESTI', 'FATURA_KESILDI', 'KISMI_TAHSIL_EDILDI', 'TAHSIL_EDILDI', 'IPTAL'] as const

/** Taşınmaz satış listesi (filtre: status, propertyId, cashCariId, q arama, sort, dateFrom/dateTo). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const propertyId = searchParams.get('propertyId')
    const cashCariId = searchParams.get('cashCariId')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'tapu_desc'
    const dateFrom = searchParams.get('dateFrom')
    const dateTo = searchParams.get('dateTo')

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (propertyId) where.propertyId = propertyId
    if (cashCariId) where.cashCariId = cashCariId
    if (dateFrom || dateTo) {
      const tapuRange: { gte?: Date; lte?: Date } = {}
      if (dateFrom) tapuRange.gte = new Date(dateFrom)
      if (dateTo) {
        const end = new Date(dateTo)
        end.setHours(23, 59, 59, 999)
        tapuRange.lte = end
      }
      where.tapuTarihi = tapuRange
    }
    if (q && q.length > 0) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { cashCari: { name: { contains: q, mode: 'insensitive' } } },
        { portfoyRef: { contains: q, mode: 'insensitive' } },
      ]
    }

    type Order = { tapuTarihi?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; totalAmount?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ tapuTarihi: 'desc' }, { createdAt: 'desc' }]
    if (sort === 'tapu_asc') orderBy = [{ tapuTarihi: 'asc' }, { createdAt: 'asc' }]
    else if (sort === 'tapu_desc') orderBy = [{ tapuTarihi: 'desc' }, { createdAt: 'desc' }]
    else if (sort === 'created_asc') orderBy = [{ createdAt: 'asc' }]
    else if (sort === 'created_desc') orderBy = [{ createdAt: 'desc' }]
    else if (sort === 'amount_asc') orderBy = [{ totalAmount: 'asc' }, { createdAt: 'desc' }]
    else if (sort === 'amount_desc') orderBy = [{ totalAmount: 'desc' }, { createdAt: 'desc' }]

    const list = await prisma.propertySale.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, type: true, propertyType: true, status: true } },
        cashCari: { select: { id: true, name: true, vknTckn: true } },
        defaultAccount: { select: { id: true, name: true, type: true } },
        invoice: { select: { id: true, series: true, number: true, totalAmount: true, paidAmount: true, status: true } },
        installments: { orderBy: { sortOrder: 'asc' } },
      },
    })

    const serialized = list.map((s) => ({
      ...s,
      satisBedeli: Number(s.satisBedeli),
      kdvOrani: Number(s.kdvOrani),
      tevkifatOrani: s.tevkifatOrani != null ? Number(s.tevkifatOrani) : null,
      komisyonOrani: s.komisyonOrani != null ? Number(s.komisyonOrani) : null,
      komisyonTutar: s.komisyonTutar != null ? Number(s.komisyonTutar) : null,
      netAmount: Number(s.netAmount),
      totalVat: Number(s.totalVat),
      totalAmount: Number(s.totalAmount),
      paidAmount: Number(s.paidAmount),
      installments: s.installments.map((i) => ({
        ...i,
        tutar: Number(i.tutar),
      })),
      invoice: s.invoice
        ? {
            ...s.invoice,
            totalAmount: Number(s.invoice.totalAmount),
            paidAmount: Number(s.invoice.paidAmount),
          }
        : null,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Property sales list error:', error)
    return NextResponse.json({ error: 'Taşınmaz satış listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni taşınmaz satış kaydı. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      cashCariId,
      portfoyRef,
      status,
      satisBedeli,
      currency,
      tapuTarihi,
      kdvOrani,
      kdvDahil,
      tevkifatOrani,
      komisyonOrani,
      komisyonTutar,
      pesinTaksit,
      defaultAccountId,
      notes,
      installments,
    } = body as {
      propertyId?: string
      cashCariId?: string
      portfoyRef?: string
      status?: string
      satisBedeli?: number
      currency?: string
      tapuTarihi?: string
      kdvOrani?: number
      kdvDahil?: boolean
      komisyonOrani?: number
      komisyonTutar?: number
      tevkifatOrani?: number
      pesinTaksit?: string
      defaultAccountId?: string
      notes?: string
      installments?: Array<{ vadeTarihi: string; tutar: number }>
    }

    if (!propertyId || !cashCariId || satisBedeli == null) {
      return NextResponse.json({ error: 'propertyId, cashCariId ve satisBedeli zorunludur' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: propertyId } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })
    const cari = await prisma.cashCari.findUnique({ where: { id: cashCariId } })
    if (!cari) return NextResponse.json({ error: 'Cari (alıcı) bulunamadı' }, { status: 404 })

    const st = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'DRAFT'
    const pesin = pesinTaksit === 'TAKSIT' ? 'TAKSIT' : 'PESIN'

    const sale = await prisma.propertySale.create({
      data: {
        propertyId,
        cashCariId,
        portfoyRef: portfoyRef?.trim() || null,
        status: st,
        satisBedeli: Number(satisBedeli),
        currency: currency === 'USD' || currency === 'EUR' ? currency : 'TRY',
        tapuTarihi: tapuTarihi ? new Date(tapuTarihi) : null,
        kdvOrani: Number(kdvOrani) || 18,
        kdvDahil: !!kdvDahil,
        tevkifatOrani: tevkifatOrani != null ? Number(tevkifatOrani) : null,
        komisyonOrani: komisyonOrani != null ? Number(komisyonOrani) : null,
        komisyonTutar: komisyonTutar != null ? Number(komisyonTutar) : null,
        pesinTaksit: pesin,
        defaultAccountId: defaultAccountId || null,
        notes: notes?.trim() || null,
      },
      include: {
        property: { select: { id: true, title: true, type: true, propertyType: true } },
        cashCari: { select: { id: true, name: true } },
        defaultAccount: { select: { id: true, name: true } },
        installments: true,
      },
    })

    if (pesin === 'TAKSIT' && Array.isArray(installments) && installments.length > 0) {
      for (let i = 0; i < installments.length; i++) {
        const inst = installments[i]
        await prisma.propertySaleInstallment.create({
          data: {
            propertySaleId: sale.id,
            vadeTarihi: new Date(inst.vadeTarihi),
            tutar: Number(inst.tutar) || 0,
            sortOrder: i,
          },
        })
      }
    }

    const withInstallments = await prisma.propertySale.findUnique({
      where: { id: sale.id },
      include: {
        property: { select: { id: true, title: true, type: true, propertyType: true } },
        cashCari: { select: { id: true, name: true } },
        defaultAccount: { select: { id: true, name: true } },
        installments: { orderBy: { sortOrder: 'asc' } },
      },
    })

    return NextResponse.json({
      ...withInstallments,
      satisBedeli: Number(withInstallments!.satisBedeli),
      kdvOrani: Number(withInstallments!.kdvOrani),
      tevkifatOrani: withInstallments!.tevkifatOrani != null ? Number(withInstallments!.tevkifatOrani) : null,
      komisyonOrani: withInstallments!.komisyonOrani != null ? Number(withInstallments!.komisyonOrani) : null,
      komisyonTutar: withInstallments!.komisyonTutar != null ? Number(withInstallments!.komisyonTutar) : null,
      netAmount: Number(withInstallments!.netAmount),
      totalVat: Number(withInstallments!.totalVat),
      totalAmount: Number(withInstallments!.totalAmount),
      paidAmount: Number(withInstallments!.paidAmount),
      installments: withInstallments!.installments.map((i) => ({ ...i, tutar: Number(i.tutar) })),
    })
  } catch (error) {
    console.error('Property sale create error:', error)
    return NextResponse.json({ error: 'Taşınmaz satış kaydı oluşturulamadı' }, { status: 500 })
  }
}
