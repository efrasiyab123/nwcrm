import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { role?: string; isActive?: boolean }
    const data: { role?: string; isActive?: boolean } = {}
    if (typeof body.role === 'string' && body.role.trim()) data.role = body.role.trim()
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (!Object.keys(data).length) {
      return NextResponse.json({ error: 'Guncellenecek alan yok' }, { status: 400 })
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, email: true, firstName: true, lastName: true, role: true, isActive: true },
    })

    return NextResponse.json({ success: true, user })
  } catch (error) {
    console.error('User patch error:', error)
    return NextResponse.json({ error: 'Kullanici guncellenemedi' }, { status: 500 })
  }
}
