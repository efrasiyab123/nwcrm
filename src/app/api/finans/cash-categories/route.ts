import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Gelir veya gider kategorileri (type=INCOME | EXPENSE) */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type') ?? 'EXPENSE'
    const categories = await prisma.cashCategory.findMany({
      where: { type },
      orderBy: { order: 'asc' },
      include: {
        subcategories: { orderBy: { order: 'asc' }, select: { id: true, name: true, order: true } },
      },
    })
    return NextResponse.json(categories)
  } catch (error) {
    console.error('Cash categories GET error:', error)
    return NextResponse.json({ error: 'Kategoriler alınamadı' }, { status: 500 })
  }
}
