import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { resolveMediaUrl } from '@/lib/mediaRef'
import { access } from 'fs/promises'
import { constants as fsConstants } from 'fs'
import path from 'path'

const DEFAULT_LIMIT = 8
const MAX_LIMIT = 24
const RATE_LIMIT_MAX = 60
const RATE_LIMIT_WINDOW_MS = 60_000

const rateLimitBucket = new Map<string, { count: number; resetAt: number }>()

function parseLimit(searchParams: URLSearchParams): number {
  const raw = Number(searchParams.get('limit') ?? DEFAULT_LIMIT)
  if (!Number.isFinite(raw)) return DEFAULT_LIMIT
  return Math.min(Math.max(Math.trunc(raw), 1), MAX_LIMIT)
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return req.headers.get('x-real-ip') || 'unknown'
}

function applyRateLimit(clientKey: string): boolean {
  const now = Date.now()
  const current = rateLimitBucket.get(clientKey)

  if (!current || current.resetAt <= now) {
    rateLimitBucket.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return true
  }

  if (current.count >= RATE_LIMIT_MAX) return false
  current.count += 1
  return true
}

function getAllowedOrigins(): string[] {
  const configured = process.env.WEBSITE_ALLOWED_ORIGINS
  if (!configured) return ['http://localhost:5500', 'http://127.0.0.1:5500']

  return configured
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}

function resolveCorsHeaders(origin: string | null): HeadersInit {
  const allowedOrigins = getAllowedOrigins()
  const allowOrigin = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0]

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  }
}

function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return true
  return getAllowedOrigins().includes(origin)
}

function toAbsoluteUrl(req: NextRequest, value?: string | null): string | null {
  const resolved = resolveMediaUrl(value)
  if (!resolved) return null
  if (resolved.startsWith('http://') || resolved.startsWith('https://')) return resolved
  return `${req.nextUrl.origin}${resolved}`
}

async function isResolvableMedia(ref: string | null | undefined): Promise<boolean> {
  const resolved = resolveMediaUrl(ref)
  if (!resolved) return false

  if (resolved.startsWith('http://') || resolved.startsWith('https://')) return true

  if (resolved.startsWith('/uploads/')) {
    const filePath = path.join(process.cwd(), 'public', resolved.replace(/^\//, ''))
    try {
      await access(filePath, fsConstants.F_OK)
      return true
    } catch {
      return false
    }
  }

  if (resolved.startsWith('/api/media/')) {
    const key = decodeURIComponent(resolved.replace('/api/media/', ''))
    if (!key) return false
    const exists = await prisma.storedMedia.findUnique({
      where: { mediaKey: key },
      select: { id: true },
    })
    return Boolean(exists)
  }

  return true
}

async function resolveFirstAvailableImageUrl(req: NextRequest, refs: Array<string | null | undefined>): Promise<string | null> {
  for (const ref of refs) {
    if (!ref) continue
    const ok = await isResolvableMedia(ref)
    if (!ok) continue
    const absolute = toAbsoluteUrl(req, ref)
    if (absolute) return absolute
  }
  return null
}

export async function OPTIONS(req: NextRequest) {
  if (!isOriginAllowed(req.headers.get('origin'))) {
    return NextResponse.json({ error: 'Origin is not allowed' }, { status: 403 })
  }

  return new NextResponse(null, {
    status: 204,
    headers: resolveCorsHeaders(req.headers.get('origin')),
  })
}

export async function GET(req: NextRequest) {
  const origin = req.headers.get('origin')
  if (!isOriginAllowed(origin)) {
    return NextResponse.json({ error: 'Origin is not allowed' }, { status: 403 })
  }

  const clientIp = getClientIp(req)
  if (!applyRateLimit(clientIp)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: resolveCorsHeaders(origin) })
  }

  try {
    const limit = parseLimit(req.nextUrl.searchParams)
    const properties = await prisma.property.findMany({
      where: {
        deletedAt: null,
        status: { notIn: ['Deleted', 'Archived', 'Sold'] },
        publishOnWebsite: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        title: true,
        type: true,
        propertyType: true,
        status: true,
        city: true,
        district: true,
        bedrooms: true,
        bathrooms: true,
        sqftGross: true,
        price: true,
        currency: true,
        mainimage: true,
        createdAt: true,
        images: {
          orderBy: { id: 'asc' },
          take: 3,
          select: { url: true },
        },
      },
    })

    const items = await Promise.all(
      properties.map(async (item) => {
        const imageCandidates = [item.mainimage, ...item.images.map((img) => img.url)]
        const imageUrl = await resolveFirstAvailableImageUrl(req, imageCandidates)
        return {
        id: item.id,
        title: item.title,
        type: item.type,
        propertyType: item.propertyType,
        status: item.status,
        city: item.city,
        district: item.district,
        bedrooms: item.bedrooms,
        bathrooms: item.bathrooms,
        sqftGross: item.sqftGross,
        price: item.price,
        currency: item.currency,
        imageUrl,
        createdAt: item.createdAt,
        }
      }),
    )

    return NextResponse.json(
      { items },
      {
        headers: {
          ...resolveCorsHeaders(origin),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    )
  } catch (error) {
    console.error('Public properties GET error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500, headers: resolveCorsHeaders(origin) })
  }
}
