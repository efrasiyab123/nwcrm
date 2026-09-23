import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

/** Personel atama dropdown için kullanıcı listesi (id, email, ad soyad) */
export async function GET(req: NextRequest) {
  if (!(await getToken({ req, secret: process.env.NEXTAUTH_SECRET }))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        role: true,
        isActive: true,
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { email: 'asc' }],
    })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Users list error:', error)
    return NextResponse.json({ error: 'Kullanıcı listesi alınamadı' }, { status: 500 })
  }
}
