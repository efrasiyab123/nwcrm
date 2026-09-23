import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { distanceKm, hasCoordinates } from '@/lib/geo'
export async function GET(req: NextRequest) {
  if (!(await getToken({ req, secret: process.env.NEXTAUTH_SECRET }))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const q = req.nextUrl.searchParams
  const lat = Number(q.get('lat')),
    lng = Number(q.get('lng')),
    radius = Number(q.get('radius'))
  if (!q.has('lat') || !q.has('lng') || !hasCoordinates(lat, lng) || !Number.isFinite(radius) || radius <= 0 || radius > 100)
    return NextResponse.json({ error: 'Geçerli merkez ve 0–100 km yarıçap gerekli' }, { status: 400 })
  try {
    const latDelta = radius / 110.574
    const lngDelta = radius / (111.32 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)))
    const candidates = await prisma.property.findMany({
      where: {
        deletedAt: null,
        status: { in: ['Active', 'Aktif'] },
        latitude: { gte: lat - latDelta, lte: lat + latDelta },
        longitude: { gte: lng - lngDelta, lte: lng + lngDelta },
      },
      select: { id: true, title: true, latitude: true, longitude: true, price: true, currency: true },
    })
    const matched = candidates
      .map((p) => ({ ...p, distance: distanceKm(lat, lng, p.latitude!, p.longitude!) }))
      .filter((p) => p.distance <= radius)
      .sort((a, b) => a.distance - b.distance)
    return NextResponse.json({ total: matched.length, properties: matched.slice(0, 50) })
  } catch {
    return NextResponse.json({ error: 'Bölgedeki mülkler yüklenemedi' }, { status: 500 })
  }
}
