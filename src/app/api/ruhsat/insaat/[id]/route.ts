import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { missingPermitDocs } from '@/lib/building-permit'
import { addBuildingEvent, buildingProjectFields, permitActor, serializeBuildingProject } from '@/lib/building-permit-server'

type Ctx = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params
    const project = await prisma.buildingProject.findUnique({
      where: { id },
      include: {
        // File bytes stay in the database; the page only needs the list.
        documents: {
          select: { id: true, docType: true, originalFileName: true, mimeType: true, fileSize: true, uploadedByName: true, uploadedAt: true },
          orderBy: { uploadedAt: 'asc' },
        },
        events: { orderBy: { createdAt: 'desc' }, take: 200 },
      },
    })
    if (!project) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...serializeBuildingProject(project),
      missingDocs: missingPermitDocs(project.stage, project.documents.map((d) => d.docType), project.notRequiredDocs).map((d) => d.key),
    })
  } catch (error) {
    console.error('Building project detail error:', error)
    return NextResponse.json({ error: 'İnşaat bilgileri alınamadı' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    const body = await req.json().catch(() => ({}))
    const fields = buildingProjectFields(body)
    if (!fields.name) return NextResponse.json({ error: 'İnşaat adı zorunlu' }, { status: 400 })
    if (!(await prisma.buildingProject.count({ where: { id } }))) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })

    const updated = await prisma.buildingProject.update({ where: { id }, data: fields })
    await addBuildingEvent({ projectId: id, eventType: 'UPDATED', note: 'Genel bilgiler güncellendi', actor })
    return NextResponse.json(serializeBuildingProject(updated))
  } catch (error) {
    console.error('Building project update error:', error)
    return NextResponse.json({ error: 'İnşaat güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params
    // Documents and history are removed with the project (onDelete: Cascade).
    await prisma.buildingProject.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Building project delete error:', error)
    return NextResponse.json({ error: 'İnşaat silinemedi' }, { status: 500 })
  }
}
