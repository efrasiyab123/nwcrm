import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { normalizePhone } from '@/lib/whatsapp'
import type { Prisma } from '@prisma/client'
import { currentAccess } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'

async function requireUser(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  return Boolean(id)
}

export async function GET(req: NextRequest) {
  if (!(await requireUser(req))) {
    return NextResponse.json({ error: 'Giriş gerekli' }, { status: 401 })
  }

  const { searchParams } = new URL(req.url)
  const q = String(searchParams.get('q') || '').trim()
  const tip = String(searchParams.get('tip') || '').trim()
  const durum = String(searchParams.get('durum') || '').trim()
  const sehir = String(searchParams.get('sehir') || '').trim()
  const ilce = String(searchParams.get('ilce') || '').trim()
  const mahalle = String(searchParams.get('mahalle') || '').trim()
  const kaynak = String(searchParams.get('kaynak') || '').trim()
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const limit = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 50)))
  const skip = (page - 1) * limit

  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const where: Prisma.CustomerWhereInput = {
    AND: [customerOfficeWhere(member)],
    ...(tip ? { tip } : {}),
    ...(durum ? { durum } : {}),
    ...(sehir ? { sehir: { contains: sehir, mode: 'insensitive' } } : {}),
    ...(ilce ? { ilce: { contains: ilce, mode: 'insensitive' } } : {}),
    ...(mahalle ? { mahalle: { contains: mahalle, mode: 'insensitive' } } : {}),
    ...(kaynak ? { kaynak: { contains: kaynak, mode: 'insensitive' } } : {}),
    ...(q
      ? {
          OR: [
            { adSoyad: { contains: q, mode: 'insensitive' } },
            { telefon: { contains: q, mode: 'insensitive' } },
            { telefon2: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  try {
    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where: { ...where, whatsappOptOut: false },
        select: {
          id: true,
          adSoyad: true,
          telefon: true,
          telefon2: true,
          tip: true,
          durum: true,
          sehir: true,
          ilce: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.customer.count({ where: { ...where, whatsappOptOut: false } }),
    ])

    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        normalizedPhone: normalizePhone(item.telefon || ''),
        normalizedPhone2: normalizePhone(item.telefon2 || ''),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  } catch {
    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        select: {
          id: true,
          adSoyad: true,
          telefon: true,
          telefon2: true,
          tip: true,
          durum: true,
          sehir: true,
          ilce: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.customer.count({ where }),
    ])

    return NextResponse.json({
      items: items.map((item) => ({
        ...item,
        normalizedPhone: normalizePhone(item.telefon || ''),
        normalizedPhone2: normalizePhone(item.telefon2 || ''),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    })
  }
}
