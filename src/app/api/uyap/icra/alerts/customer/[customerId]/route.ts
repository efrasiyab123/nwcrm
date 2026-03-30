import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

function canViewCustomerScope(role?: string | null) {
  const r = String(role || '').toLowerCase()
  return ['admin', 'superadmin', 'manager', 'yonetici'].includes(r)
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ customerId: string }> },
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    if (!canViewCustomerScope((token?.role as string) || null)) {
      return NextResponse.json({ hasActiveLien: false, restricted: true })
    }
    const { customerId } = await params
    const list = await prisma.enforcementLien.findMany({
      where: {
        ownerId: customerId,
        propertyScope: 'customer',
        lienStatus: { in: ['ACTIVE', 'REMOVAL_IN_PROGRESS'] },
      },
      select: { id: true, isBlockingSale: true, remainingAmount: true },
    })
    return NextResponse.json({
      hasActiveLien: list.length > 0,
      activeCount: list.length,
      blockingCount: list.filter((x) => x.isBlockingSale).length,
      remainingAmount: list.reduce((s, x) => s + Number(x.remainingAmount || 0), 0),
    })
  } catch (error) {
    console.error('Customer lien alert error:', error)
    return NextResponse.json({ error: 'Müşteri haciz bilgisi alınamadı' }, { status: 500 })
  }
}
