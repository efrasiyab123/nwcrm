import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { readFile } from 'fs/promises'
import path from 'path'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ documentId: string }> }) {
  try {
    const { documentId } = await params
    const doc = await prisma.contractorProjectDocument.findUnique({ where: { id: documentId } })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    const abs = path.isAbsolute(doc.filePath) ? doc.filePath : path.join(process.cwd(), doc.filePath)
    const buf = await readFile(abs)
    return new NextResponse(buf, {
      headers: {
        'Content-Type': doc.mimeType || 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.originalFileName || doc.fileName)}"`,
        'Content-Length': String(buf.length),
      },
    })
  } catch (error) {
    console.error('Ruhsat proje doc download error:', error)
    return NextResponse.json({ error: 'Belge indirilemedi' }, { status: 500 })
  }
}
