import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['TASLAK', 'ONAYLANDI', 'GECERLI', 'SURESI_DOLDU'] as const

/** Liste: propertyId, status, bankName, q (arama), sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const bankName = searchParams.get('bankName')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'report_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (bankName) where.bankName = { contains: bankName, mode: 'insensitive' }
    if (q) {
      where.OR = [
        { bankName: { contains: q, mode: 'insensitive' } },
        { valuationCompany: { contains: q, mode: 'insensitive' } },
        { reportNo: { contains: q, mode: 'insensitive' } },
        { property: { title: { contains: q, mode: 'insensitive' } } },
      ]
    }

    type Order = { reportDate?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; valuationAmount?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ reportDate: 'desc' }]
    if (sort === 'report_asc') orderBy = [{ reportDate: 'asc' }]
    else if (sort === 'report_desc') orderBy = [{ reportDate: 'desc' }]
    else if (sort === 'created_desc') orderBy = [{ createdAt: 'desc' }]
    else if (sort === 'amount_desc') orderBy = [{ valuationAmount: 'desc' }]
    else if (sort === 'amount_asc') orderBy = [{ valuationAmount: 'asc' }]

    const list = await prisma.propertyValuation.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, address: true, city: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
      },
    })

    const serialized = list.map((v) => ({
      ...v,
      valuationAmount: Number(v.valuationAmount),
      exchangeRate: v.exchangeRate != null ? Number(v.exchangeRate) : null,
      valuationAmountTry: v.valuationAmountTry != null ? Number(v.valuationAmountTry) : null,
      suggestedLoanAmount: v.suggestedLoanAmount != null ? Number(v.suggestedLoanAmount) : null,
      ltvRatio: v.ltvRatio != null ? Number(v.ltvRatio) : null,
      hasDocument: v.documents.length > 0,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Valuations list error:', error)
    return NextResponse.json({ error: 'Değerleme listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni değerleme kaydı */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      bankName,
      valuationCompany,
      reportNo,
      reportDate,
      expiryDate,
      valuationAmount,
      currency,
      exchangeRate,
      valuationAmountTry,
      vatIncluded,
      suggestedLoanAmount,
      ltvRatio,
      grossArea,
      netArea,
      valuationMethod,
      riskNote,
      riskScore,
      description,
      status,
    } = body as Record<string, unknown>

    if (!propertyId || !bankName || !reportDate || valuationAmount == null) {
      return NextResponse.json({ error: 'Taşınmaz, banka adı, rapor tarihi ve ekspertiz değeri zorunludur' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })

    const st = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'TASLAK'

    const valuation = await prisma.propertyValuation.create({
      data: {
        propertyId: String(propertyId),
        bankName: String(bankName),
        valuationCompany: valuationCompany ? String(valuationCompany) : null,
        reportNo: reportNo ? String(reportNo) : null,
        reportDate: new Date(String(reportDate)),
        expiryDate: expiryDate ? new Date(String(expiryDate)) : null,
        valuationAmount: Number(valuationAmount),
        currency: currency === 'USD' || currency === 'EUR' ? String(currency) : 'TRY',
        exchangeRate: exchangeRate != null ? Number(exchangeRate) : null,
        valuationAmountTry: valuationAmountTry != null ? Number(valuationAmountTry) : null,
        vatIncluded: !!vatIncluded,
        suggestedLoanAmount: suggestedLoanAmount != null ? Number(suggestedLoanAmount) : null,
        ltvRatio: ltvRatio != null ? Number(ltvRatio) : null,
        grossArea: grossArea != null ? Number(grossArea) : null,
        netArea: netArea != null ? Number(netArea) : null,
        valuationMethod: valuationMethod ? String(valuationMethod) : null,
        riskNote: riskNote ? String(riskNote) : null,
        riskScore: riskScore != null ? Number(riskScore) : null,
        description: description ? String(description) : null,
        status: String(st),
      },
      include: {
        property: { select: { id: true, title: true } },
      },
    })

    return NextResponse.json({
      ...valuation,
      valuationAmount: Number(valuation.valuationAmount),
      exchangeRate: valuation.exchangeRate != null ? Number(valuation.exchangeRate) : null,
      valuationAmountTry: valuation.valuationAmountTry != null ? Number(valuation.valuationAmountTry) : null,
      suggestedLoanAmount: valuation.suggestedLoanAmount != null ? Number(valuation.suggestedLoanAmount) : null,
      ltvRatio: valuation.ltvRatio != null ? Number(valuation.ltvRatio) : null,
    })
  } catch (error) {
    console.error('Valuation create error:', error)
    return NextResponse.json({ error: 'Değerleme kaydı oluşturulamadı' }, { status: 500 })
  }
}
