import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const { key } = await params
    const mediaKey = decodeURIComponent(key)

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
        'Cache-Control': 'private, max-age=31536000, immutable',
        'Last-Modified': new Date(media.createdAt).toUTCString(),
      },
    })
  } catch (error) {
    console.error('Get media error:', error)
    return NextResponse.json({ error: 'Dosya okunamadi' }, { status: 500 })
  }
}
