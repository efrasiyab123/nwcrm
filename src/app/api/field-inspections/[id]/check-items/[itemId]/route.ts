import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { InspectionItemStatus } from '@prisma/client'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const { id, itemId } = await params
    const inspection = await prisma.fieldInspection.findUnique({ where: { id } })
    if (!inspection) return NextResponse.json({ error: 'Saha kontrolü bulunamadı' }, { status: 404 })

    const body = await req.json()
    const { status, note } = body as { status?: InspectionItemStatus; note?: string | null }
    const data: Record<string, unknown> = {}
    if (status !== undefined) {
      data.status = status
      data.hasIssue = status === 'MINOR' || status === 'MAJOR'
      data.requiresPhoto = status === 'MINOR' || status === 'MAJOR'
    }
    if (note !== undefined) data.note = note ?? null

    const item = await prisma.inspectionCheckItem.updateMany({
      where: { id: itemId, inspectionId: id },
      data,
    })
    if (item.count === 0) return NextResponse.json({ error: 'Kontrol maddesi bulunamadı' }, { status: 404 })
    const updated = await prisma.inspectionCheckItem.findFirst({
      where: { id: itemId, inspectionId: id },
    })
    return NextResponse.json({ success: true, item: updated })
  } catch (error) {
    console.error('Check item PATCH error:', error)
    return NextResponse.json({ error: 'Güncellenemedi' }, { status: 500 })
  }
}
