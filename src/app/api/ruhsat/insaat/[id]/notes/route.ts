import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { addBuildingEvent, permitActor } from '@/lib/building-permit-server'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    const body = await req.json().catch(() => ({}))
    const note = typeof body?.note === 'string' ? body.note.trim() : ''
    if (!note) return NextResponse.json({ error: 'Not boş olamaz' }, { status: 400 })
    if (note.length > 5000) return NextResponse.json({ error: 'Not en fazla 5000 karakter olabilir' }, { status: 400 })
    if (!(await prisma.buildingProject.count({ where: { id } }))) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })

    await addBuildingEvent({ projectId: id, eventType: 'NOTE', note, actor })
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch (error) {
    console.error('Building project note error:', error)
    return NextResponse.json({ error: 'Not eklenemedi' }, { status: 500 })
  }
}
