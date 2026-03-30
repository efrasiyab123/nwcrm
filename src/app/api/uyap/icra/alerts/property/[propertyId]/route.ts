import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ propertyId: string }> },
) {
  try {
    const { propertyId } = await params
    const list = await prisma.enforcementLien.findMany({
      where: {
        propertyId,
        lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] },
      },
      select: { id: true, isBlockingSale: true, remainingAmount: true, creditorName: true },
    })
    const activeCount = list.length
    const blockingCount = list.filter((x) => x.isBlockingSale).length
    const remaining = list.reduce((s, x) => s + Number(x.remainingAmount || 0), 0)
    return NextResponse.json({
      hasActiveLien: activeCount > 0,
      activeCount,
      blockingCount,
      remainingAmount: remaining,
      topCreditors: Array.from(new Set(list.map((x) => x.creditorName))).slice(0, 3),
    })
  } catch (error) {
    console.error('Property lien alert error:', error)
    return NextResponse.json({ error: 'Haciz uyarısı alınamadı' }, { status: 500 })
  }
}
