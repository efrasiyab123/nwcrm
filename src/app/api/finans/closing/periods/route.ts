import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dönem listesi (ay/yıl). */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const year = searchParams.get('year')
    const status = searchParams.get('status')

    const where: { year?: number; status?: string } = {}
    if (year) where.year = parseInt(year, 10)
    if (status) where.status = status

    const periods = await prisma.closingPeriod.findMany({
      where,
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    })
    return NextResponse.json(periods)
  } catch (error) {
    console.error('Closing periods GET error:', error)
    return NextResponse.json({ error: 'Dönemler alınamadı' }, { status: 500 })
  }
}

/** Yeni dönem oluştur veya get-or-create. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { year, month } = body as { year?: number; month?: number }
    const y = year ?? new Date().getFullYear()
    const m = month ?? new Date().getMonth() + 1
    if (m < 1 || m > 12) return NextResponse.json({ error: 'Geçersiz ay (1-12)' }, { status: 400 })

    const existing = await prisma.closingPeriod.findFirst({ where: { year: y, month: m } })
    if (existing) return NextResponse.json(existing, { status: 200 })

    const period = await prisma.closingPeriod.create({
      data: { year: y, month: m, status: 'OPEN' },
    })
    return NextResponse.json(period, { status: 201 })
  } catch (error) {
    console.error('Closing periods POST error:', error)
    return NextResponse.json({ error: 'Dönem oluşturulamadı' }, { status: 500 })
  }
}
