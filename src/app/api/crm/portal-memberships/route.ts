import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const q = String(searchParams.get('q') || '').trim()

    const items = await prisma.customerPortalMembership.findMany({
      where: q
        ? {
            customer: {
              OR: [{ adSoyad: { contains: q, mode: 'insensitive' } }, { telefon: { contains: q, mode: 'insensitive' } }],
            },
          }
        : undefined,
      include: {
        customer: {
          select: { id: true, adSoyad: true, telefon: true, email: true, durum: true },
        },
        package: {
          select: { id: true, name: true, code: true, isActive: true },
        },
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: 500,
    })

    return NextResponse.json(items)
  } catch (error) {
    console.error('Portal memberships GET error:', error)
    return NextResponse.json({ error: 'Üyelikler getirilemedi' }, { status: 500 })
  }
}
