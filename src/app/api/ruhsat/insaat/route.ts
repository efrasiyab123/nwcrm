import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { BUILDING_STAGE_KEYS, BUILDING_STATUS_VALUES, missingPermitDocs, requiredDocCount } from '@/lib/building-permit'
import { addBuildingEvent, buildingProjectFields, permitActor, serializeBuildingProject } from '@/lib/building-permit-server'

// Access is enforced by proxy.ts as ruhsat.insaat.<action>.

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const q = (searchParams.get('q') || '').trim()
    const status = (searchParams.get('status') || '').trim()
    const stage = (searchParams.get('stage') || '').trim()

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = ['name', 'city', 'district', 'neighborhood', 'block', 'parcel', 'ownerName', 'contractorName', 'permitNo'].map((f) => ({
        [f]: { contains: q, mode: 'insensitive' },
      }))
    }
    if (BUILDING_STATUS_VALUES.includes(status)) where.status = status
    if (BUILDING_STAGE_KEYS.includes(stage)) where.stage = stage

    const rows = await prisma.buildingProject.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }],
      take: 500,
      include: { documents: { select: { docType: true } } },
    })
    return NextResponse.json({
      list: rows.map(({ documents, ...r }) => ({
        ...serializeBuildingProject(r),
        missingDocCount: missingPermitDocs(r.stage, documents.map((d) => d.docType), r.notRequiredDocs).length,
        requiredDocCount: requiredDocCount(r.stage, r.notRequiredDocs),
        documentCount: documents.length,
      })),
      total: rows.length,
    })
  } catch (error) {
    console.error('Building project list error:', error)
    return NextResponse.json({ error: 'İnşaat listesi alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await permitActor(req)
    const body = await req.json().catch(() => ({}))
    const fields = buildingProjectFields(body)
    if (!fields.name) return NextResponse.json({ error: 'İnşaat adı zorunlu' }, { status: 400 })
    const status = ['HAZIRLIK', 'BEKLIYOR'].includes(body?.status) ? body.status : 'HAZIRLIK'

    const created = await prisma.buildingProject.create({ data: { ...fields, status, createdById: actor?.id ?? null } })
    await addBuildingEvent({ projectId: created.id, eventType: 'CREATED', toStatus: status, note: 'İnşaat kaydı oluşturuldu — Yapı Ruhsatı aşaması başladı', actor })
    return NextResponse.json(serializeBuildingProject(created), { status: 201 })
  } catch (error) {
    console.error('Building project create error:', error)
    return NextResponse.json({ error: 'İnşaat kaydı oluşturulamadı' }, { status: 500 })
  }
}
