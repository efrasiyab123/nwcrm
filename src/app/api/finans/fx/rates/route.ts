import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { ensureRatesForRange } from '@/lib/fx'

/** GET /api/finans/fx/rates?start=YYYY-MM-DD&end=YYYY-MM-DD&base=USD,EUR&quote=TRY
 * Kur listesi (grafik/rapor için). Eksik günler varsa on-demand doldurulur.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const start = searchParams.get('start')
    const end = searchParams.get('end')
    const base = searchParams.get('base') || 'USD,EUR'
    const quote = searchParams.get('quote') || 'TRY'

    const startDate = start ? new Date(start + 'T00:00:00.000Z') : new Date()
    const endDate = end ? new Date(end + 'T23:59:59.999Z') : new Date()
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json({ error: 'Geçerli start ve end (YYYY-MM-DD) girin' }, { status: 400 })
    }

    const bases = base.split(',').map((b) => b.trim().toUpperCase()).filter(Boolean)
    const rates = await prisma.fxRate.findMany({
      where: {
        date: { gte: startDate, lte: endDate },
        baseCurrency: { in: bases.length ? bases : ['USD', 'EUR'] },
        quoteCurrency: quote,
      },
      orderBy: [{ date: 'asc' }, { baseCurrency: 'asc' }],
    })

    const fill = searchParams.get('fill') !== 'false'
    if (fill && rates.length === 0) {
      const { filled, missing } = await ensureRatesForRange(startDate, endDate)
      if (filled > 0) {
        const again = await prisma.fxRate.findMany({
          where: { date: { gte: startDate, lte: endDate }, quoteCurrency: quote },
          orderBy: [{ date: 'asc' }, { baseCurrency: 'asc' }],
        })
        return NextResponse.json({
          rates: again.map((r) => ({ date: r.date.toISOString().slice(0, 10), base: r.baseCurrency, quote: r.quoteCurrency, rate: Number(r.rate), source: r.source })),
          filled,
          missing,
        })
      }
    }

    return NextResponse.json({
      rates: rates.map((r) => ({ date: r.date.toISOString().slice(0, 10), base: r.baseCurrency, quote: r.quoteCurrency, rate: Number(r.rate), source: r.source })),
    })
  } catch (error) {
    console.error('FX rates GET error:', error)
    return NextResponse.json({ error: 'Kurlar alınamadı' }, { status: 500 })
  }
}
