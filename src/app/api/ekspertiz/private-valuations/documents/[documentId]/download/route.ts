import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { readFile } from 'fs/promises'
import { resolvePrivateValuationFilePath } from '@/lib/private-valuation-uploads'

async function readImageThumb(absolutePath: string): Promise<Buffer> {
  const sharp = (await import('sharp')).default
  return sharp(await readFile(absolutePath))
    .rotate()
    .resize({ width: 160, height: 160, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer()
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const thumb = req.nextUrl.searchParams.get('thumb') === '1'
    const asAttachment = req.nextUrl.searchParams.get('attachment') === '1'
    const doc = await prisma.privateValuationDocument.findUnique({ where: { id: documentId } })
    if (!doc) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    const absolutePath = resolvePrivateValuationFilePath(doc.filePath)
    if (!absolutePath) return NextResponse.json({ error: 'Dosya bulunamadı' }, { status: 404 })

    if (thumb && (doc.mimeType || '').startsWith('image/')) {
      try {
        const buffer = await readImageThumb(absolutePath)
        return new NextResponse(buffer, {
          headers: {
            'Content-Type': 'image/jpeg',
            'Content-Disposition': 'inline',
            'Content-Length': String(buffer.length),
            'Cache-Control': 'private, max-age=604800',
          },
        })
      } catch {
        /* fall through to full file */
      }
    }

    const buffer = await readFile(absolutePath)
    const filename = doc.originalFileName || doc.fileName
    const disposition = asAttachment
      ? `attachment; filename="${encodeURIComponent(filename)}"`
      : `inline; filename="${encodeURIComponent(filename)}"`
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': doc.mimeType || 'application/pdf',
        'Content-Disposition': disposition,
        'Content-Length': String(buffer.length),
        'Cache-Control': thumb ? 'private, max-age=3600' : 'private, max-age=300',
      },
    })
  } catch (error) {
    console.error('Private valuation document download error:', error)
    return NextResponse.json({ error: 'Belge indirilemedi' }, { status: 500 })
  }
}
