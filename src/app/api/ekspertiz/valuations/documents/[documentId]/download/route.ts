import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import path from 'path'
import { readFile } from 'fs/promises'

/** PDF proxy indirme (doğrudan public URL yok) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const doc = await prisma.propertyValuationDocument.findUnique({
      where: { id: documentId },
      include: { valuation: { select: { propertyId: true } } },
    })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })

    const absolutePath = path.isAbsolute(doc.filePath) ? doc.filePath : path.join(process.cwd(), doc.filePath)
    const buffer = await readFile(absolutePath)

    const filename = doc.originalFileName || doc.fileName
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': doc.mimeType || 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(filename)}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (error) {
    console.error('Valuation document download error:', error)
    return NextResponse.json({ error: 'Belge indirilemedi' }, { status: 500 })
  }
}
