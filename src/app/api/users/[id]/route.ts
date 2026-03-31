import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { hash } from 'bcryptjs'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { role?: string; isActive?: boolean; newPassword?: string }
    const data: { role?: string; isActive?: boolean; passwordHash?: string } = {}
    if (typeof body.role === 'string' && body.role.trim()) data.role = body.role.trim()
    if (typeof body.isActive === 'boolean') data.isActive = body.isActive
    if (typeof body.newPassword === 'string' && body.newPassword.trim()) {
      const plain = body.newPassword.trim()
      if (plain.length < 6) {
        return NextResponse.json({ error: 'Yeni şifre en az 6 karakter olmalı' }, { status: 400 })
      }
      data.passwordHash = await hash(plain, 12)
    }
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

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    await prisma.user.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('User delete error:', error)
    const message = error instanceof Error ? error.message.toLowerCase() : ''
    if (message.includes('foreign key')) {
      return NextResponse.json({ error: 'Kullanıcı ilişkili kayıtlara sahip. Önce ilişkileri temizleyin.' }, { status: 400 })
    }
    return NextResponse.json({ error: 'Kullanici silinemedi' }, { status: 500 })
  }
}
