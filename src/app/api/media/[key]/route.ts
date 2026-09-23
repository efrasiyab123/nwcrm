import { createHash } from 'node:crypto'
import { currentAccess } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const { key } = await params
    const mediaKey = decodeURIComponent(key)

    const actor = await currentAccess(req)
    if (!actor) {
      const token = req.nextUrl.searchParams.get('selection') || ''
      const shared = /^[A-Za-z0-9_-]{43}$/.test(token) ? await prisma.crmSharedSelection.findFirst({ where: { tokenHash: createHash('sha256').update(token).digest('hex'), expiresAt: { gt: new Date() }, revokedAt: null } }) : null
      const allowed = await prisma.property.count({ where: { deletedAt: null, status: { not: 'Sold' }, ...(shared ? { id: { in: shared.propertyIds } } : { publishOnWebsite: true, status: { in: ['Active','Aktif'] } }), OR: [{ mainimage: mediaKey }, { mainimage: `/api/media/${mediaKey}` }, { images: { some: { url: { in: [mediaKey, `/api/media/${mediaKey}`] } } } }] } })
      if (!allowed) return NextResponse.json({ error: 'Dosya erişimi yok' }, { status: 403 })
    }
    const media = await prisma.storedMedia.findUnique({
      where: { mediaKey },
      select: { content: true, mimeType: true, size: true, createdAt: true },
    })

    if (!media) {
      return NextResponse.json({ error: 'Dosya bulunamadi' }, { status: 404 })
    }

    return new NextResponse(media.content, {
      status: 200,
      headers: {
        'Content-Type': media.mimeType || 'application/octet-stream',
        'Content-Length': String(media.size),
        'Cache-Control': 'private, no-store',
        'Last-Modified': new Date(media.createdAt).toUTCString(),
      },
    })
  } catch (error) {
    console.error('Get media error:', error)
    return NextResponse.json({ error: 'Dosya okunamadi' }, { status: 500 })
  }
}
