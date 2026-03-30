import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { InspectionMediaType } from '@prisma/client'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const media = await prisma.inspectionMedia.findMany({
      where: { inspectionId: id },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(media)
  } catch (error) {
    console.error('Inspection media GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })

    const body = await req.json()
    const { path, mediaType, caption, checkItemId, roomId, itemKey, category } = body as {
      path: string
      mediaType: InspectionMediaType | string
      caption?: string | null
      checkItemId?: string | null
      roomId?: string | null
      itemKey?: string | null
      category?: string | null
    }
    if (!path || typeof path !== 'string') {
      return NextResponse.json({ error: 'path zorunlu' }, { status: 400 })
    }
    const type: InspectionMediaType =
      mediaType === 'pdf' || mediaType === 'video' ? mediaType : 'photo'

    const media = await prisma.inspectionMedia.create({
      data: {
        inspectionId: id,
        mediaType: type,
        path: path.trim(),
        caption: caption ?? null,
        checkItemId: checkItemId ?? null,
        roomId: roomId ?? null,
        itemKey: itemKey ?? null,
        category: category ?? null,
      },
    })
    return NextResponse.json({ success: true, media }, { status: 201 })
  } catch (error) {
    console.error('Inspection media POST error:', error)
    return NextResponse.json({ error: 'Medya eklenemedi' }, { status: 500 })
  }
}
