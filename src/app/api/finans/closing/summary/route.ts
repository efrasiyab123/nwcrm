import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Seçili dönem için üst özet bar: toplam brüt, kesinti, ödenecek net, ödenen, kalan. */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const periodId = searchParams.get('periodId')
    if (!periodId) return NextResponse.json({ error: 'periodId gerekli' }, { status: 400 })

    const summaries = await prisma.payrollSummary.findMany({
      where: { periodId },
      select: {
        totalBrut: true,
        totalDeductions: true,
        payableNet: true,
        paidAmount: true,
      },
    })

    const totalBrut = summaries.reduce((s, p) => s + Number(p.totalBrut), 0)
    const totalDeductions = summaries.reduce((s, p) => s + Number(p.totalDeductions), 0)
    const odenecekNet = summaries.reduce((s, p) => s + Number(p.payableNet), 0)
    const odenen = summaries.reduce((s, p) => s + Number(p.paidAmount), 0)
    const kalan = odenecekNet - odenen

    return NextResponse.json({
      periodId,
      totalBrut,
      totalKesinti: totalDeductions,
      odenecekNet,
      odenen,
      kalan,
    })
  } catch (error) {
    console.error('Closing summary GET error:', error)
    return NextResponse.json({ error: 'Özet alınamadı' }, { status: 500 })
  }
}
