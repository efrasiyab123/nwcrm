import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Prim/Kapanış modülü için personel listesi (dropdown). */
export async function GET() {
  try {
    const users = await prisma.user.findMany({
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      select: { id: true, firstName: true, lastName: true, email: true, role: true },
    })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Closing users GET error:', error)
    return NextResponse.json({ error: 'Personel listesi alınamadı' }, { status: 500 })
  }
}
