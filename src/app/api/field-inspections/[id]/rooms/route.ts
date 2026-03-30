import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })
    if (inspection.status !== 'IN_PROGRESS' && inspection.status !== 'NEEDS_INFO') {
      return NextResponse.json({ error: 'Sadece devam eden kontrole oda eklenebilir' }, { status: 400 })
    }

    const body = await req.json()
    const { roomType, roomName } = body as { roomType?: string; roomName?: string }
    if (!roomType || !roomName) {
      return NextResponse.json({ error: 'roomType ve roomName zorunlu' }, { status: 400 })
    }

    const maxOrder = await prisma.inspectionRoom
      .aggregate({ where: { inspectionId: id }, _max: { order: true } })
      .then((r) => r._max.order ?? -1)

    const room = await prisma.inspectionRoom.create({
      data: {
        inspectionId: id,
        roomType: String(roomType).trim(),
        roomName: String(roomName).trim(),
        order: maxOrder + 1,
      },
    })
    return NextResponse.json({ success: true, room }, { status: 201 })
  } catch (error) {
    console.error('Inspection room POST error:', error)
    return NextResponse.json({ error: 'Oda eklenemedi' }, { status: 500 })
  }
}
