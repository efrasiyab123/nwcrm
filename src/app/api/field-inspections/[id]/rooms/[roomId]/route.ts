import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; roomId: string }> }
) {
  try {
    const { id, roomId } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })
    if (inspection.status !== 'IN_PROGRESS' && inspection.status !== 'NEEDS_INFO') {
      return NextResponse.json({ error: 'Sadece devam eden kontrolden oda silinebilir' }, { status: 400 })
    }

    await prisma.inspectionRoom.deleteMany({
      where: { id: roomId, inspectionId: id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Inspection room DELETE error:', error)
    return NextResponse.json({ error: 'Oda silinemedi' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; roomId: string }> }
) {
  try {
    const { id, roomId } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })

    const body = await req.json()
    const { roomName, roomType, order } = body as { roomName?: string; roomType?: string; order?: number }
    const data: Record<string, unknown> = {}
    if (typeof roomName === 'string') data.roomName = roomName.trim()
    if (typeof roomType === 'string') data.roomType = roomType.trim()
    if (typeof order === 'number') data.order = order

    const room = await prisma.inspectionRoom.updateMany({
      where: { id: roomId, inspectionId: id },
      data,
    })
    if (room.count === 0) return NextResponse.json({ error: 'Oda bulunamadı' }, { status: 404 })
    const updated = await prisma.inspectionRoom.findFirst({
      where: { id: roomId, inspectionId: id },
    })
    return NextResponse.json({ success: true, room: updated })
  } catch (error) {
    console.error('Inspection room PATCH error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
