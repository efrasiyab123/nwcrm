import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { BUILDING_STAGE_KEYS, STAGE_COMPLETION_FIELDS, missingPermitDocs, stageLabel } from '@/lib/building-permit'
import { addBuildingEvent, parseDate, permitActor } from '@/lib/building-permit-server'

// Stage workflow of a construction file:
//   complete — every required document of the current stage is in and its completion details are given → next stage
//   back     — return to the previous stage (correcting a mistaken completion)
//   progress — construction stage: progress % and start date
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const p = await prisma.buildingProject.findUnique({ where: { id }, include: { documents: { select: { docType: true } } } })
    if (!p) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })
    const idx = BUILDING_STAGE_KEYS.indexOf(p.stage)

    if (body.action === 'progress') {
      if (p.stage !== 'INSAAT') return NextResponse.json({ error: 'İlerleme sadece inşaat aşamasında girilir' }, { status: 400 })
      const progress = Number(body.progress)
      if (!Number.isInteger(progress) || progress < 0 || progress > 100) return NextResponse.json({ error: 'İlerleme 0–100 arası olmalı' }, { status: 400 })
      const start = body.constructionStartDate === undefined ? p.constructionStartDate : parseDate(body.constructionStartDate)
      await prisma.buildingProject.update({ where: { id }, data: { progress, constructionStartDate: start } })
      const parts = []
      if (progress !== p.progress) parts.push(`İlerleme %${p.progress} → %${progress}`)
      if (String(start ?? '') !== String(p.constructionStartDate ?? '')) parts.push(`İnşaata başlama: ${start ? start.toLocaleDateString('tr-TR') : '—'}`)
      if (typeof body.note === 'string' && body.note.trim()) parts.push(body.note.trim())
      if (parts.length) await addBuildingEvent({ projectId: id, eventType: 'PROGRESS', note: parts.join('\n'), actor })
      return NextResponse.json({ ok: true })
    }

    if (body.action === 'back') {
      if (idx <= 0) return NextResponse.json({ error: 'İlk aşamadasınız' }, { status: 400 })
      const prev = BUILDING_STAGE_KEYS[idx - 1]
      await prisma.buildingProject.update({ where: { id }, data: { stage: prev, stageStartedAt: new Date(), status: prev === 'INSAAT' ? 'DEVAM' : 'HAZIRLIK' } })
      await addBuildingEvent({ projectId: id, eventType: 'STAGE', note: `${stageLabel(p.stage)} → ${stageLabel(prev)} aşamasına geri alındı`, actor })
      return NextResponse.json({ ok: true })
    }

    if (body.action !== 'complete') return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
    if (p.stage === 'TAMAMLANDI') return NextResponse.json({ error: 'Tüm aşamalar tamamlandı' }, { status: 400 })

    const missing = missingPermitDocs(p.stage, p.documents.map((d) => d.docType), p.notRequiredDocs)
    if (missing.length)
      return NextResponse.json({ error: `Eksik belgeler var: ${missing.map((d) => d.label).join(', ')}`, missing: missing.map((d) => d.key) }, { status: 400 })

    // Completion details (ruhsat no/tarihi, iskân no/tarihi…): given now or already on the record.
    const data: Record<string, unknown> = {}
    const summary: string[] = []
    for (const f of STAGE_COMPLETION_FIELDS[p.stage] ?? []) {
      const raw = body[f.key]
      const value = f.type === 'date' ? (raw !== undefined ? parseDate(raw) : null) : typeof raw === 'string' && raw.trim() ? raw.trim() : null
      const current = (p as unknown as Record<string, unknown>)[f.key]
      const finalValue = value ?? current
      if (!finalValue) return NextResponse.json({ error: `${f.label} girilmeli` }, { status: 400 })
      data[f.key] = finalValue
      summary.push(`${f.label}: ${finalValue instanceof Date ? finalValue.toLocaleDateString('tr-TR') : String(finalValue)}`)
    }
    if (p.stage === 'INSAAT') data.progress = 100

    const next = BUILDING_STAGE_KEYS[idx + 1]
    await prisma.buildingProject.update({
      where: { id },
      data: { ...data, stage: next, stageStartedAt: new Date(), status: next === 'INSAAT' ? 'DEVAM' : 'HAZIRLIK' },
    })
    await addBuildingEvent({
      projectId: id,
      eventType: 'STAGE',
      note: [`${stageLabel(p.stage)} tamamlandı → ${stageLabel(next)}${next === 'TAMAMLANDI' ? '' : ' aşamasına geçildi'}`, ...summary].join('\n'),
      actor,
    })
    return NextResponse.json({ ok: true, stage: next })
  } catch (error) {
    console.error('Building project stage error:', error)
    return NextResponse.json({ error: 'Aşama güncellenemedi' }, { status: 500 })
  }
}
