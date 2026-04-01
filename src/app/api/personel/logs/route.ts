import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const q = String(searchParams.get('q') || '').trim()
    const userId = String(searchParams.get('userId') || '').trim()
    const action = String(searchParams.get('action') || '').trim()
    const entityType = String(searchParams.get('entityType') || '').trim()
    const from = String(searchParams.get('from') || '').trim()
    const to = String(searchParams.get('to') || '').trim()
    const offset = Math.max(0, Number(searchParams.get('offset') || 0))
    const limit = Math.min(200, Math.max(20, Number(searchParams.get('limit') || 50)))

    const where: Record<string, unknown> = {}
    if (userId) where.userId = userId
    if (action) where.action = action
    if (entityType) where.entityType = entityType
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
      }
    }
    if (q) {
      where.OR = [
        { userName: { contains: q, mode: 'insensitive' } },
        { userEmail: { contains: q, mode: 'insensitive' } },
        { action: { contains: q, mode: 'insensitive' } },
        { entityType: { contains: q, mode: 'insensitive' } },
        { entityLabel: { contains: q, mode: 'insensitive' } },
      ]
    }

    const [items, total] = await Promise.all([
      prisma.personnelActionLog.findMany({
        where,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: offset,
        take: limit,
      }),
      prisma.personnelActionLog.count({ where }),
    ])

    return NextResponse.json({ items, total, offset, limit })
  } catch (error) {
    console.error('Personnel logs GET error:', error)
    return NextResponse.json({ error: 'Personel logları getirilemedi' }, { status: 500 })
  }
}
