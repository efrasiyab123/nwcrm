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
    const doc = await prisma.leaseSubscriptionDocument.findUnique({ where: { id: documentId } })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    const abs = path.isAbsolute(doc.filePath) ? doc.filePath : path.join(process.cwd(), doc.filePath)
    const buffer = await readFile(abs)
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': doc.mimeType || 'application/pdf',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(doc.originalFileName || doc.fileName)}"`,
        'Content-Length': String(buffer.length),
      },
    })
  } catch (error) {
    console.error('Lease subscription document download error:', error)
    return NextResponse.json({ error: 'Belge indirilemedi' }, { status: 500 })
  }
}
