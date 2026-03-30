import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Sözleşme listesi. Filtre: status, contractType, cashCariId, search */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const status = searchParams.get('status')
    const contractType = searchParams.get('contractType')
    const cashCariId = searchParams.get('cashCariId')
    const search = searchParams.get('search')?.trim()

    const where: Record<string, unknown> = {}
    if (status) where.status = status
    if (contractType) where.contractType = contractType
    if (cashCariId) where.cashCariId = cashCariId
    if (search) {
      where.OR = [
        { contractNo: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ]
    }

    const list = await prisma.contract.findMany({
      where,
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
      include: { cashCari: { select: { id: true, name: true } } },
    })

    const serialized = list.map((c) => ({
      ...c,
      totalAmount: c.totalAmount != null ? Number(c.totalAmount) : null,
      vatRate: c.vatRate != null ? Number(c.vatRate) : null,
      tevkifatRate: c.tevkifatRate != null ? Number(c.tevkifatRate) : null,
      depositAmount: c.depositAmount != null ? Number(c.depositAmount) : null,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Contracts list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

/** Yeni sözleşme. contractNo otomatik: SZL-YYYY-NNN */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      name,
      contractType,
      cashCariId,
      startDate,
      endDate,
      status,
      currency,
      totalAmount,
      vatIncluded,
      vatRate,
      tevkifatRate,
      invoiceWillBeIssued,
      billingPeriod,
      dueDays,
      paymentMethod,
      lateFeeNote,
      depositAmount,
      depositReturnNote,
      notes,
    } = body as Record<string, unknown>

    if (!name || !contractType || !cashCariId || !startDate) {
      return NextResponse.json({ error: 'name, contractType, cashCariId, startDate zorunlu' }, { status: 400 })
    }

    const cari = await prisma.cashCari.findUnique({ where: { id: cashCariId as string } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const year = new Date().getFullYear()
    const last = await prisma.contract.findFirst({
      where: { contractNo: { startsWith: `SZL-${year}-` } },
      orderBy: { contractNo: 'desc' },
      select: { contractNo: true },
    })
    const num = last ? parseInt(last.contractNo.split('-')[2] || '0', 10) + 1 : 1
    const contractNo = `SZL-${year}-${String(num).padStart(3, '0')}`

    const contract = await prisma.contract.create({
      data: {
        contractNo,
        name: String(name),
        contractType: String(contractType),
        cashCariId: String(cashCariId),
        startDate: new Date(startDate as string),
        endDate: endDate ? new Date(endDate as string) : null,
        status: (status as string) || 'DRAFT',
        currency: (currency as string) || 'TRY',
        totalAmount: totalAmount != null ? Number(totalAmount) : null,
        vatIncluded: vatIncluded !== false,
        vatRate: vatRate != null ? Number(vatRate) : null,
        tevkifatRate: tevkifatRate != null ? Number(tevkifatRate) : null,
        invoiceWillBeIssued: invoiceWillBeIssued !== false,
        billingPeriod: billingPeriod as string || null,
        dueDays: dueDays != null ? Number(dueDays) : 30,
        paymentMethod: paymentMethod as string || null,
        lateFeeNote: lateFeeNote as string || null,
        depositAmount: depositAmount != null ? Number(depositAmount) : null,
        depositReturnNote: depositReturnNote as string || null,
        notes: notes as string || null,
      },
      include: { cashCari: { select: { id: true, name: true } } },
    })

    return NextResponse.json({
      ...contract,
      totalAmount: contract.totalAmount != null ? Number(contract.totalAmount) : null,
      vatRate: contract.vatRate != null ? Number(contract.vatRate) : null,
      tevkifatRate: contract.tevkifatRate != null ? Number(contract.tevkifatRate) : null,
      depositAmount: contract.depositAmount != null ? Number(contract.depositAmount) : null,
    })
  } catch (error) {
    console.error('Contract create error:', error)
    return NextResponse.json({ error: 'Sözleşme oluşturulamadı' }, { status: 500 })
  }
}
