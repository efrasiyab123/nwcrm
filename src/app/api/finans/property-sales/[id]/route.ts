import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'TAPU_BEKLENIYOR', 'TAPU_GERCEKLESTI', 'FATURA_KESILDI', 'KISMI_TAHSIL_EDILDI', 'TAHSIL_EDILDI', 'IPTAL'] as const

/** Tek taşınmaz satış detayı. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const sale = await prisma.propertySale.findUnique({
      where: { id },
      include: {
        property: true,
        cashCari: true,
        defaultAccount: true,
        invoice: {
          include: {
            payments: { include: { receipt: { select: { id: true, receiptNo: true, receiptDate: true, amount: true, status: true } } } },
          },
        },
        installments: { orderBy: { sortOrder: 'asc' } },
      },
    })
    if (!sale) return NextResponse.json({ error: 'Taşınmaz satış bulunamadı' }, { status: 404 })

    return NextResponse.json({
      ...sale,
      satisBedeli: Number(sale.satisBedeli),
      kdvOrani: Number(sale.kdvOrani),
      tevkifatOrani: sale.tevkifatOrani != null ? Number(sale.tevkifatOrani) : null,
      komisyonOrani: sale.komisyonOrani != null ? Number(sale.komisyonOrani) : null,
      komisyonTutar: sale.komisyonTutar != null ? Number(sale.komisyonTutar) : null,
      netAmount: Number(sale.netAmount),
      totalVat: Number(sale.totalVat),
      totalAmount: Number(sale.totalAmount),
      paidAmount: Number(sale.paidAmount),
      installments: sale.installments.map((i) => ({
        ...i,
        tutar: Number(i.tutar),
      })),
      invoice: sale.invoice
        ? {
            ...sale.invoice,
            totalMatrah: Number(sale.invoice.totalMatrah),
            totalVat: Number(sale.invoice.totalVat),
            totalAmount: Number(sale.invoice.totalAmount),
            paidAmount: Number(sale.invoice.paidAmount),
            payments: sale.invoice.payments.map((p) => ({
              ...p,
              allocatedAmount: Number(p.allocatedAmount),
              receipt: p.receipt ? { ...p.receipt, amount: Number(p.receipt.amount) } : null,
            })),
          }
        : null,
    })
  } catch (error) {
    console.error('Property sale get error:', error)
    return NextResponse.json({ error: 'Taşınmaz satış alınamadı' }, { status: 500 })
  }
}

/** Taşınmaz satış güncelle (DRAFT / TAPU_BEKLENIYOR iken). */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const sale = await prisma.propertySale.findUnique({ where: { id }, include: { installments: true } })
    if (!sale) return NextResponse.json({ error: 'Taşınmaz satış bulunamadı' }, { status: 404 })
    if (!['DRAFT', 'TAPU_BEKLENIYOR'].includes(sale.status)) {
      return NextResponse.json({ error: 'Sadece taslak veya tapu bekleniyor durumundaki kayıt güncellenebilir' }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const {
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
    } = body as Record<string, unknown>

    const data: Record<string, unknown> = {}
    if (portfoyRef !== undefined) data.portfoyRef = portfoyRef ? String(portfoyRef).trim() : null
    if (status !== undefined && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) data.status = status
    if (satisBedeli !== undefined) data.satisBedeli = Number(satisBedeli)
    if (currency !== undefined) data.currency = currency === 'USD' || currency === 'EUR' ? currency : 'TRY'
    if (tapuTarihi !== undefined) data.tapuTarihi = tapuTarihi ? new Date(String(tapuTarihi)) : null
    if (kdvOrani !== undefined) data.kdvOrani = Number(kdvOrani)
    if (kdvDahil !== undefined) data.kdvDahil = !!kdvDahil
    if (tevkifatOrani !== undefined) data.tevkifatOrani = tevkifatOrani != null ? Number(tevkifatOrani) : null
    if (komisyonOrani !== undefined) data.komisyonOrani = komisyonOrani != null ? Number(komisyonOrani) : null
    if (komisyonTutar !== undefined) data.komisyonTutar = komisyonTutar != null ? Number(komisyonTutar) : null
    if (pesinTaksit !== undefined) data.pesinTaksit = pesinTaksit === 'TAKSIT' ? 'TAKSIT' : 'PESIN'
    if (defaultAccountId !== undefined) data.defaultAccountId = defaultAccountId || null
    if (notes !== undefined) data.notes = notes ? String(notes).trim() : null

    await prisma.$transaction(async (tx) => {
      await tx.propertySale.update({ where: { id }, data })
      if (Array.isArray(installments)) {
        await tx.propertySaleInstallment.deleteMany({ where: { propertySaleId: id } })
        for (let i = 0; i < installments.length; i++) {
          const inst = installments[i] as { vadeTarihi: string; tutar: number }
          await tx.propertySaleInstallment.create({
            data: {
              propertySaleId: id,
              vadeTarihi: new Date(inst.vadeTarihi),
              tutar: Number(inst.tutar) || 0,
              sortOrder: i,
            },
          })
        }
      }
    })

    const updated = await prisma.propertySale.findUnique({
      where: { id },
      include: {
        property: { select: { id: true, title: true, type: true, propertyType: true } },
        cashCari: { select: { id: true, name: true } },
        defaultAccount: { select: { id: true, name: true } },
        invoice: { select: { id: true, series: true, number: true, totalAmount: true, paidAmount: true, status: true } },
        installments: { orderBy: { sortOrder: 'asc' } },
      },
    })
    return NextResponse.json({
      ...updated,
      satisBedeli: Number(updated!.satisBedeli),
      kdvOrani: Number(updated!.kdvOrani),
      tevkifatOrani: updated!.tevkifatOrani != null ? Number(updated!.tevkifatOrani) : null,
      komisyonOrani: updated!.komisyonOrani != null ? Number(updated!.komisyonOrani) : null,
      komisyonTutar: updated!.komisyonTutar != null ? Number(updated!.komisyonTutar) : null,
      netAmount: Number(updated!.netAmount),
      totalVat: Number(updated!.totalVat),
      totalAmount: Number(updated!.totalAmount),
      paidAmount: Number(updated!.paidAmount),
      installments: updated!.installments.map((i) => ({ ...i, tutar: Number(i.tutar) })),
      invoice: updated!.invoice
        ? { ...updated!.invoice, totalAmount: Number(updated!.invoice.totalAmount), paidAmount: Number(updated!.invoice.paidAmount) }
        : null,
    })
  } catch (error) {
    console.error('Property sale update error:', error)
    return NextResponse.json({ error: 'Taşınmaz satış güncellenemedi' }, { status: 500 })
  }
}
