import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Dashboard: devam eden, evrak bekleyen, randevu yaklaşan, bu ay tamamlanan */
export async function GET() {
  try {
    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)
    const inProgressStatuses = ['DRAFT', 'DOCS_PENDING', 'APPOINTMENT_SET', 'UNDER_REVIEW', 'READY_FOR_TRANSFER']

    const [devamEden, evrakBekleyen, randevuYaklasan, buAyTamamlanan, bankaBazli] = await Promise.all([
      prisma.tapuTransaction.count({ where: { status: { in: inProgressStatuses } } }),
      prisma.tapuTransaction.count({ where: { status: 'DOCS_PENDING' } }),
      prisma.tapuTransaction.count({
        where: {
          status: { in: inProgressStatuses },
          randevuTarihi: { gte: now, lte: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000) },
        },
      }),
      prisma.tapuTransaction.count({
        where: {
          status: 'TRANSFER_COMPLETED',
          islemTarihi: { gte: startOfMonth, lte: endOfMonth },
        },
      }),
      prisma.tapuTransaction.groupBy({
        by: ['bankId'],
        where: { bankId: { not: null } },
        _count: { id: true },
      }),
    ])

    const bankaList = await prisma.bank.findMany({
      where: { isActive: true },
      select: { id: true, bankName: true },
      orderBy: { displayOrder: 'asc' },
    })
    const bankaMap = Object.fromEntries(bankaList.map((b) => [b.id, b.bankName]))
    const bankaBazliList = bankaBazli.map((x) => ({ bankId: x.bankId, bankName: bankaMap[x.bankId!] ?? '—', count: x._count.id }))

    return NextResponse.json({
      devamEden,
      evrakBekleyen,
      randevuYaklasan,
      buAyTamamlanan,
      bankaBazli: bankaBazliList,
    })
  } catch (error) {
    console.error('Tapu stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
