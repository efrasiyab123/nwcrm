import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dönem listesi (hakediş filtre için) */
export async function GET() {
  try {
    const periods = await prisma.closingPeriod.findMany({
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      take: 24,
    })
    return NextResponse.json(periods)
  } catch (error) {
    console.error('Hakedis periods error:', error)
    return NextResponse.json({ error: 'Dönemler alınamadı' }, { status: 500 })
  }
}
