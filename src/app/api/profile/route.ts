import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { compare, hash } from 'bcryptjs'
import { prisma } from '@/lib/db'
import { passwordProblem } from '@/lib/password-policy'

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
    const { firstName, lastName, birthDate, avatar, currentPassword, newPassword } = body as {
      firstName?: string
      lastName?: string
      birthDate?: string | null
      avatar?: string | null
      currentPassword?: string
      newPassword?: string
    }

    const dbUser = await prisma.user.findUnique({ where: { id: userId } })
    if (!dbUser) return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    if (!dbUser.isActive) return NextResponse.json({ error: 'Hesap aktif değil' }, { status: 403 })
    for (const value of [firstName, lastName]) {
      if (value != null && (typeof value !== 'string' || value.length > 100)) {
        return NextResponse.json({ error: 'Ad ve soyad en fazla 100 karakter olmalı' }, { status: 400 })
      }
    }
    if (
      avatar != null &&
      (typeof avatar !== 'string' || (avatar !== dbUser.avatar && !/^(?:\/?uploads\/)?[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|gif)$/i.test(avatar)))
    ) {
      return NextResponse.json({ error: 'Geçerli bir profil fotoğrafı yükleyin' }, { status: 400 })
    }
    if (
      birthDate != null &&
      birthDate !== '' &&
      (typeof birthDate !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) ||
        !Number.isFinite(Date.parse(birthDate)) ||
        new Date(birthDate).toISOString().slice(0, 10) !== birthDate ||
        new Date(birthDate) > new Date())
    ) {
      return NextResponse.json({ error: 'Geçerli bir doğum tarihi girin' }, { status: 400 })
    }

    const updateData: {
      firstName?: string | null
      lastName?: string | null
      birthDate?: Date | null
      avatar?: string | null
      passwordHash?: string
    } = {}

    if (firstName !== undefined) updateData.firstName = firstName?.trim() || null
    if (lastName !== undefined) updateData.lastName = lastName?.trim() || null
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
      const problem = passwordProblem(newPassword.trim())
      if (problem) {
        return NextResponse.json({ error: problem }, { status: 400 })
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
