import { currentAccess, allRecords } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
export async function GET(req: NextRequest) {
  if (!(await getToken({ req, secret: process.env.NEXTAUTH_SECRET }))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 100)
  try {
    if (req.nextUrl.searchParams.get('type') === 'customer') {
      return NextResponse.json(
        await prisma.customer.findMany({
          where: { ...(!allRecords(actor.role) ? { advisorId: actor.id } : {}), adSoyad: { contains: q, mode: 'insensitive' } },
          select: { id: true, adSoyad: true },
          orderBy: { adSoyad: 'asc' },
          take: 30,
        }),
      )
    }
    return NextResponse.json(
      await prisma.property.findMany({
        where: { ...(!allRecords(actor.role) ? { portfolioAdvisorId: actor.id } : {}), deletedAt: null, title: { contains: q, mode: 'insensitive' } },
        select: { id: true, title: true },
        orderBy: { title: 'asc' },
        take: 30,
      }),
    )
  } catch {
    return NextResponse.json({ error: 'Seçenekler yüklenemedi' }, { status: 500 })
  }
}
