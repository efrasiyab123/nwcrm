import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { PERMIT_DOCS, buildingStatus, permitDocLabel, statusesForStage } from '@/lib/building-permit'
import { addBuildingEvent, permitActor } from '@/lib/building-permit-server'

// Changes the status within the current stage. For "Eksik Belge" the chosen missing documents are
// written into the history entry, so the file shows exactly what the authority asked for.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    const body = await req.json().catch(() => ({}))
    const status = String(body?.status || '')

    const project = await prisma.buildingProject.findUnique({ where: { id }, select: { status: true, stage: true } })
    if (!project) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })
    if (!statusesForStage(project.stage).some((s) => s.value === status)) return NextResponse.json({ error: 'Bu aşamada geçersiz durum' }, { status: 400 })

    const note = typeof body?.note === 'string' ? body.note.trim() : ''
    const stageKeys = PERMIT_DOCS.filter((d) => d.stage === project.stage).map((d) => d.key)
    const missing: string[] = Array.isArray(body?.missingDocs) ? body.missingDocs.filter((k: unknown) => typeof k === 'string' && stageKeys.includes(k)) : []
    const parts = [
      status === 'EKSIK' && missing.length ? `Eksik belgeler: ${missing.map(permitDocLabel).join(', ')}` : '',
      note,
    ].filter(Boolean)
    if (status === project.status && !parts.length) return NextResponse.json({ ok: true })

    await prisma.buildingProject.update({ where: { id }, data: { status } })
    await addBuildingEvent({
      projectId: id,
      eventType: 'STATUS',
      fromStatus: project.status,
      toStatus: status,
      note: parts.join('\n') || `${buildingStatus(status, project.stage).label}`,
      actor,
    })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Building project status error:', error)
    return NextResponse.json({ error: 'Durum güncellenemedi' }, { status: 500 })
  }
}
