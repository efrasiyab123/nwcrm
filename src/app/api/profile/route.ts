import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { compare, hash } from 'bcryptjs'
import { prisma } from '@/lib/db'

async function getUserIdFromRequest(req: NextRequest): Promise<string | null> {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' ? id : null
}

export async function GET(req: NextRequest) {
  try {
    const userId = await getUserIdFromRequest(req)
    if (!userId) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        birthDate: true,
        avatar: true,
        role: true,
      },
    })
    if (!user) return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    const birthDateStr = user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null
    return NextResponse.json({
      ...user,
      birthDate: birthDateStr,
    })
  } catch (e) {
    console.error('Profile GET error:', e)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const userId = await getUserIdFromRequest(req)
    if (!userId) {
      return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    }

    const body = await req.json().catch(() => ({}))
    const {
      firstName,
      lastName,
      birthDate,
      avatar,
      currentPassword,
      newPassword,
    } = body as {
      firstName?: string
      lastName?: string
      birthDate?: string | null
      avatar?: string | null
      currentPassword?: string
      newPassword?: string
    }

    const dbUser = await prisma.user.findUnique({ where: { id: userId } })
    if (!dbUser) return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })

    const updateData: {
      firstName?: string | null
      lastName?: string | null
      birthDate?: Date | null
      avatar?: string | null
      passwordHash?: string
    } = {}

    if (firstName !== undefined) updateData.firstName = firstName === '' ? null : String(firstName).trim() || null
    if (lastName !== undefined) updateData.lastName = lastName === '' ? null : String(lastName).trim() || null
    if (avatar !== undefined) updateData.avatar = avatar === '' ? null : (avatar as string) || null
    if (birthDate !== undefined) {
      updateData.birthDate = birthDate && String(birthDate).trim() ? new Date(birthDate as string) : null
    }

    if (newPassword && typeof newPassword === 'string' && newPassword.trim()) {
      if (!currentPassword || typeof currentPassword !== 'string') {
        return NextResponse.json({ error: 'Mevcut şifre giriniz' }, { status: 400 })
      }
      const valid = await compare(currentPassword, dbUser.passwordHash)
      if (!valid) {
        return NextResponse.json({ error: 'Mevcut şifre hatalı' }, { status: 400 })
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Yeni şifre en az 6 karakter olmalı' }, { status: 400 })
      }
      updateData.passwordHash = await hash(newPassword.trim(), 12)
    }

    await prisma.user.update({
      where: { id: userId },
      data: updateData,
    })

    return NextResponse.json({ success: true, message: 'Profil güncellendi' })
  } catch (e) {
    console.error('Profile PATCH error:', e)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}
