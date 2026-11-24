import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { decryptPrivateMedia } from '@/lib/private-media'
import { permitDocLabel } from '@/lib/building-permit'
import { addBuildingEvent, permitActor, permitDocMediaKey, refreshReadiness } from '@/lib/building-permit-server'

type Ctx = { params: Promise<{ docId: string }> }

// Opens a document in the browser; ?download=1 saves it instead.
export async function GET(req: NextRequest, { params }: Ctx) {
  try {
    const { docId } = await params
    const doc = await prisma.buildingProjectDocument.findUnique({ where: { id: docId } })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    const bytes = decryptPrivateMedia(doc.fileData, permitDocMediaKey(doc.id))
    const disposition = new URL(req.url).searchParams.get('download') ? 'attachment' : 'inline'
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': doc.mimeType,
        'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(doc.originalFileName)}`,
        'Content-Length': String(bytes.length),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (error) {
    console.error('Building project document download error:', error)
    return NextResponse.json({ error: 'Belge açılamadı' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  try {
    const { docId } = await params
    const actor = await permitActor(req)
    const doc = await prisma.buildingProjectDocument.findUnique({ where: { id: docId }, select: { projectId: true, docType: true, originalFileName: true } })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    await prisma.buildingProjectDocument.delete({ where: { id: docId } })
    await addBuildingEvent({
      projectId: doc.projectId,
      eventType: 'DOC_DELETE',
      note: `${permitDocLabel(doc.docType)}: ${doc.originalFileName} silindi`,
      actor,
    })
    await refreshReadiness(doc.projectId, actor)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Building project document delete error:', error)
    return NextResponse.json({ error: 'Belge silinemedi' }, { status: 500 })
  }
}
