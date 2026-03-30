import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const soon = new Date(today)
    soon.setDate(soon.getDate() + 30)

    const [aktif, bitecek30, yenilemeBekleyen, iptal, gecikmeliKira] = await Promise.all([
      prisma.leaseContract.count({ where: { status: 'ACTIVE' } }),
      prisma.leaseContract.count({ where: { endDate: { gte: today, lte: soon }, status: { in: ['ACTIVE', 'EXPIRING_SOON'] } } }),
      prisma.leaseContract.count({ where: { status: 'RENEWAL_PENDING' } }),
      prisma.leaseContract.count({ where: { status: { in: ['TERMINATED', 'CANCELLED'] } } }),
      prisma.leaseAccrual.count({ where: { status: 'OVERDUE' } }),
    ])

    return NextResponse.json({ aktif, bitecek30, yenilemeBekleyen, iptal, gecikmeliKira })
  } catch (error) {
    console.error('Lease stats error:', error)
    return NextResponse.json({ error: 'İstatistikler alınamadı' }, { status: 500 })
  }
}
