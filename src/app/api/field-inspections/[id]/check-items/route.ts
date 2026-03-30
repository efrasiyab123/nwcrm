import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { InspectionItemStatus } from '@prisma/client'

const ROOM_ITEM_KEYS = [
  'floor', 'wall', 'ceiling', 'door_window', 'electric', 'note',
] as const
const ROOM_ITEM_LABELS: Record<string, string> = {
  floor: 'Zemin (parke/seramik)',
  wall: 'Duvar',
  ceiling: 'Tavan',
  door_window: 'Kapı/Pencere',
  electric: 'Elektrik',
  note: 'Not',
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const items = await prisma.inspectionCheckItem.findMany({
      where: { inspectionId: id },
      include: { room: true },
      orderBy: [{ roomId: 'asc' }, { category: 'asc' }, { itemKey: 'asc' }],
    })
    return NextResponse.json(items)
  } catch (error) {
    console.error('Check items GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

/** Upsert a single check item or ensure room template items exist. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })

    const body = await req.json()
    const { roomId, category, itemKey, itemLabel, status, note } = body as {
      roomId?: string | null
      category?: string
      itemKey?: string
      itemLabel?: string
      status?: InspectionItemStatus
      note?: string | null
    }

    if (roomId && category && itemKey) {
      const label = itemLabel ?? ROOM_ITEM_LABELS[itemKey] ?? itemKey
      const hasIssue = status === 'MINOR' || status === 'MAJOR'
      const requiresPhoto = hasIssue
      const item = await prisma.inspectionCheckItem.upsert({
        where: {
          inspectionId_roomId_itemKey: {
            inspectionId: id,
            roomId,
            itemKey,
          },
        },
        create: {
          inspectionId: id,
          roomId,
          category,
          itemKey,
          itemLabel: label,
          status: (status as InspectionItemStatus) ?? 'NOT_CHECKED',
          hasIssue,
          requiresPhoto,
          note: note ?? null,
        },
        update: {
          ...(status !== undefined && { status: status as InspectionItemStatus }),
          ...(note !== undefined && { note: note ?? null }),
          hasIssue: status === 'MINOR' || status === 'MAJOR',
          requiresPhoto: status === 'MINOR' || status === 'MAJOR',
        },
      })
      return NextResponse.json({ success: true, item }, { status: 201 })
    }

    if (roomId) {
      const room = await prisma.inspectionRoom.findFirst({
        where: { id: roomId, inspectionId: id },
      })
      if (!room) return NextResponse.json({ error: 'Oda bulunamadı' }, { status: 404 })
      const category = 'room'
      const created: unknown[] = []
      for (const key of ROOM_ITEM_KEYS) {
        const existing = await prisma.inspectionCheckItem.findUnique({
          where: {
            inspectionId_roomId_itemKey: { inspectionId: id, roomId, itemKey: key },
          },
        })
        if (!existing) {
          const item = await prisma.inspectionCheckItem.create({
            data: {
              inspectionId: id,
              roomId,
              category,
              itemKey: key,
              itemLabel: ROOM_ITEM_LABELS[key] ?? key,
              status: 'NOT_CHECKED',
            },
          })
          created.push(item)
        }
      }
      return NextResponse.json({ success: true, items: created }, { status: 201 })
    }

    return NextResponse.json({ error: 'roomId ve category/itemKey gerekli' }, { status: 400 })
  } catch (error) {
    console.error('Check items POST error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
