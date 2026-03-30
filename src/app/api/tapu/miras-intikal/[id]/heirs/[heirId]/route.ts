import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const YAKINLIK_LIST = ['es', 'cocuk', 'anne', 'baba', 'kardes', 'diger'] as const

/** Mirasçı güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; heirId: string }> }
) {
  try {
    const { id, heirId } = await params
    const existing = await prisma.inheritanceHeir.findFirst({
      where: { id: heirId, inheritanceId: id },
    })
    if (!existing) return NextResponse.json({ error: 'Mirasçı bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    if (body.cashCariId !== undefined) data.cashCariId = body.cashCariId ? String(body.cashCariId) : existing.cashCariId
    if (body.mirasPayi !== undefined) data.mirasPayi = Math.min(100, Math.max(0, Number(body.mirasPayi)))
    if (body.tckn !== undefined) data.tckn = body.tckn ? String(body.tckn) : null
    if (body.yakinlikDerecesi !== undefined) data.yakinlikDerecesi = YAKINLIK_LIST.includes(body.yakinlikDerecesi as (typeof YAKINLIK_LIST)[number]) ? body.yakinlikDerecesi : 'diger'
    if (body.vekilCariId !== undefined) data.vekilCariId = body.vekilCariId ? String(body.vekilCariId) : null
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null

    const updated = await prisma.inheritanceHeir.update({
      where: { id: heirId },
      data,
      include: { cashCari: { select: { id: true, name: true } }, vekilCari: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...updated, mirasPayi: Number(updated.mirasPayi) })
  } catch (error) {
    console.error('Miras heir update error:', error)
    return NextResponse.json({ error: 'Mirasçı güncellenemedi' }, { status: 500 })
  }
}

/** Mirasçı sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; heirId: string }> }
) {
  try {
    const { id, heirId } = await params
    const existing = await prisma.inheritanceHeir.findFirst({
      where: { id: heirId, inheritanceId: id },
    })
    if (!existing) return NextResponse.json({ error: 'Mirasçı bulunamadı' }, { status: 404 })
    await prisma.inheritanceHeir.delete({ where: { id: heirId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Miras heir delete error:', error)
    return NextResponse.json({ error: 'Mirasçı silinemedi' }, { status: 500 })
  }
}
