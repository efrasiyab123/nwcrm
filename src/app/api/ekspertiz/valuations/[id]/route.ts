import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['TASLAK', 'ONAYLANDI', 'GECERLI', 'SURESI_DOLDU'] as const

/** Tek değerleme detayı + satış karşılaştırması (property sales) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const valuation = await prisma.propertyValuation.findUnique({
      where: { id },
      include: {
        property: true,
        documents: { orderBy: { versionNumber: 'desc' } },
      },
    })
    if (!valuation) return NextResponse.json({ error: 'Değerleme bulunamadı' }, { status: 404 })

    const sale = await prisma.propertySale.findFirst({
      where: { propertyId: valuation.propertyId, status: { not: 'IPTAL' } },
      orderBy: { tapuTarihi: 'desc' },
      select: { id: true, satisBedeli: true, currency: true, totalAmount: true },
    })

    const valAmount = Number(valuation.valuationAmount)
    const saleAmount = sale ? Number(sale.totalAmount || sale.satisBedeli) : null
    const saleCurrency = sale?.currency ?? valuation.currency
    let saleComparison: { fark: number; farkOrani: number; label: string } | null = null
    if (saleAmount != null && valAmount > 0) {
      const fark = saleAmount - valAmount
      const farkOrani = (fark / valAmount) * 100
      saleComparison = {
        fark,
        farkOrani,
        label: fark >= 0 ? `Satış ekspertizden yüksek (%${farkOrani.toFixed(1)})` : `Satış ekspertizden düşük (%${farkOrani.toFixed(1)})`,
      }
    }

    const allValuations = await prisma.propertyValuation.findMany({
      where: { propertyId: valuation.propertyId },
      orderBy: { reportDate: 'asc' },
      select: { id: true, reportDate: true, valuationAmount: true, currency: true },
    })
    let valueTrend: { degerArtisi: number; oran: number } | null = null
    if (allValuations.length >= 2) {
      const first = Number(allValuations[0].valuationAmount)
      const last = Number(allValuations[allValuations.length - 1].valuationAmount)
      const degerArtisi = last - first
      const oran = first > 0 ? (degerArtisi / first) * 100 : 0
      valueTrend = { degerArtisi, oran }
    }

    return NextResponse.json({
      ...valuation,
      valuationAmount: valAmount,
      exchangeRate: valuation.exchangeRate != null ? Number(valuation.exchangeRate) : null,
      valuationAmountTry: valuation.valuationAmountTry != null ? Number(valuation.valuationAmountTry) : null,
      suggestedLoanAmount: valuation.suggestedLoanAmount != null ? Number(valuation.suggestedLoanAmount) : null,
      ltvRatio: valuation.ltvRatio != null ? Number(valuation.ltvRatio) : null,
      documents: valuation.documents.map((d) => ({
        ...d,
        fileSize: d.fileSize,
      })),
      saleComparison,
      valueTrend,
      allValuations: allValuations.map((v) => ({
        id: v.id,
        reportDate: v.reportDate,
        valuationAmount: Number(v.valuationAmount),
        currency: v.currency,
      })),
    })
  } catch (error) {
    console.error('Valuation get error:', error)
    return NextResponse.json({ error: 'Değerleme alınamadı' }, { status: 500 })
  }
}

/** Güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const valuation = await prisma.propertyValuation.findUnique({ where: { id } })
    if (!valuation) return NextResponse.json({ error: 'Değerleme bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const fields = [
      'bankName', 'valuationCompany', 'reportNo', 'reportDate', 'expiryDate', 'valuationAmount',
      'currency', 'exchangeRate', 'valuationAmountTry', 'vatIncluded', 'suggestedLoanAmount', 'ltvRatio',
      'grossArea', 'netArea', 'valuationMethod', 'riskNote', 'riskScore', 'description', 'status',
    ]
    for (const key of fields) {
      const v = body[key]
      if (v === undefined) continue
      if (key === 'reportDate' || key === 'expiryDate') data[key] = v ? new Date(String(v)) : null
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (['valuationAmount', 'exchangeRate', 'valuationAmountTry', 'suggestedLoanAmount', 'ltvRatio', 'grossArea', 'netArea', 'riskScore'].includes(key)) data[key] = v != null ? Number(v) : null
      else if (key === 'vatIncluded') data[key] = !!v
      else if (typeof v === 'string' || typeof v === 'number') data[key] = v
    }

    const updated = await prisma.propertyValuation.update({ where: { id }, data })
    return NextResponse.json({
      ...updated,
      valuationAmount: Number(updated.valuationAmount),
      exchangeRate: updated.exchangeRate != null ? Number(updated.exchangeRate) : null,
      valuationAmountTry: updated.valuationAmountTry != null ? Number(updated.valuationAmountTry) : null,
      suggestedLoanAmount: updated.suggestedLoanAmount != null ? Number(updated.suggestedLoanAmount) : null,
      ltvRatio: updated.ltvRatio != null ? Number(updated.ltvRatio) : null,
    })
  } catch (error) {
    console.error('Valuation update error:', error)
    return NextResponse.json({ error: 'Değerleme güncellenemedi' }, { status: 500 })
  }
}

/** Sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.propertyValuation.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Valuation delete error:', error)
    return NextResponse.json({ error: 'Değerleme silinemedi' }, { status: 500 })
  }
}
