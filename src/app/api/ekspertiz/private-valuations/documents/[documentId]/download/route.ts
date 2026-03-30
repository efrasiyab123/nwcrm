import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { readFile } from 'fs/promises'
import path from 'path'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const doc = await prisma.privateValuationDocument.findUnique({ where: { id: documentId } })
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
    console.error('Private valuation document download error:', error)
    return NextResponse.json({ error: 'Belge indirilemedi' }, { status: 500 })
  }
}
