import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'
import { encryptPrivateMedia } from '@/lib/private-media'
import { PERMIT_DOC_KEYS, PERMIT_FILE_MAX_BYTES, PERMIT_FILE_TYPES, permitDocLabel } from '@/lib/building-permit'
import { addBuildingEvent, permitActor, permitDocMediaKey, refreshReadiness } from '@/lib/building-permit-server'

type Ctx = { params: Promise<{ id: string }> }

// Upload one or more files for a document item (multipart: docType + file[]).
export async function POST(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    if (!(await prisma.buildingProject.count({ where: { id } }))) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })

    const fd = await req.formData()
    const docType = String(fd.get('docType') || '')
    if (!PERMIT_DOC_KEYS.includes(docType)) return NextResponse.json({ error: 'Geçersiz belge türü' }, { status: 400 })
    const files = fd.getAll('file').filter((f): f is File => f instanceof File && f.size > 0)
    if (!files.length) return NextResponse.json({ error: 'Dosya seçilmedi' }, { status: 400 })
    for (const f of files) {
      if (f.size > PERMIT_FILE_MAX_BYTES) return NextResponse.json({ error: `${f.name}: dosya en fazla 25 MB olabilir` }, { status: 400 })
      if (!PERMIT_FILE_TYPES.includes(f.type)) return NextResponse.json({ error: `${f.name}: sadece PDF, JPG, PNG veya WEBP yüklenebilir` }, { status: 400 })
    }

    const saved = []
    for (const f of files) {
      const docId = randomUUID()
      const encrypted = encryptPrivateMedia(Buffer.from(await f.arrayBuffer()), permitDocMediaKey(docId))
      saved.push(
        await prisma.buildingProjectDocument.create({
          data: {
            id: docId,
            projectId: id,
            docType,
            originalFileName: f.name.slice(0, 255),
            mimeType: f.type,
            fileSize: f.size,
            fileData: new Uint8Array(encrypted),
            uploadedById: actor?.id ?? null,
            uploadedByName: actor?.name ?? null,
          },
          select: { id: true, docType: true, originalFileName: true, mimeType: true, fileSize: true, uploadedByName: true, uploadedAt: true },
        }),
      )
    }
    // Uploading a file means the item is needed after all.
    const project = await prisma.buildingProject.findUnique({ where: { id }, select: { notRequiredDocs: true } })
    if (project?.notRequiredDocs.includes(docType)) {
      await prisma.buildingProject.update({ where: { id }, data: { notRequiredDocs: project.notRequiredDocs.filter((k) => k !== docType) } })
    }
    await addBuildingEvent({
      projectId: id,
      eventType: 'UPLOAD',
      note: `${permitDocLabel(docType)}: ${files.map((f) => f.name).join(', ')}`,
      actor,
    })
    await refreshReadiness(id, actor)
    return NextResponse.json({ documents: saved }, { status: 201 })
  } catch (error) {
    console.error('Building project document upload error:', error)
    return NextResponse.json({ error: 'Belge yüklenemedi' }, { status: 500 })
  }
}

// Mark a document item as "not needed" for this construction, or needed again.
export async function PATCH(req: NextRequest, { params }: Ctx) {
  try {
    const { id } = await params
    const actor = await permitActor(req)
    const body = await req.json().catch(() => ({}))
    const docType = String(body?.docType || '')
    if (!PERMIT_DOC_KEYS.includes(docType)) return NextResponse.json({ error: 'Geçersiz belge türü' }, { status: 400 })
    const notRequired = body?.notRequired === true

    const project = await prisma.buildingProject.findUnique({ where: { id }, select: { notRequiredDocs: true } })
    if (!project) return NextResponse.json({ error: 'İnşaat bulunamadı' }, { status: 404 })
    const next = new Set(project.notRequiredDocs)
    if (notRequired) next.add(docType)
    else next.delete(docType)

    await prisma.buildingProject.update({ where: { id }, data: { notRequiredDocs: [...next] } })
    await addBuildingEvent({
      projectId: id,
      eventType: notRequired ? 'DOC_NOT_REQUIRED' : 'DOC_REQUIRED',
      note: `${permitDocLabel(docType)} ${notRequired ? 'gerekli değil olarak işaretlendi' : 'tekrar gerekli olarak işaretlendi'}`,
      actor,
    })
    await refreshReadiness(id, actor)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Building project document flag error:', error)
    return NextResponse.json({ error: 'Belge durumu güncellenemedi' }, { status: 500 })
  }
}
