import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Masraf kategorileri ve alt kategorileri listele (dropdown için). Diğer en sonda. */
export async function GET() {
  try {
    const categories = await prisma.expenseCategory.findMany({
      orderBy: { order: 'asc' },
      include: {
        subcategories: { orderBy: { order: 'asc' }, select: { id: true, name: true, order: true } },
      },
    })
    // Diğer kategorisini her zaman en alta al
    const sorted = [...categories].sort((a, b) => {
      if (a.name === 'Diğer') return 1
      if (b.name === 'Diğer') return -1
      return (a.order ?? 0) - (b.order ?? 0)
    })
    return NextResponse.json(sorted)
  } catch (error) {
    console.error('Expense categories GET error:', error)
    return NextResponse.json({ error: 'Kategoriler alınamadı' }, { status: 500 })
  }
}
