import { NextRequest, NextResponse } from 'next/server'
import path from 'path'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'
const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/jfif',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
]
const MAX_SIZE = 10 * 1024 * 1024 // 10MB

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.jfif',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.txt',
])

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const multi = formData.getAll('files').filter((f): f is File => f instanceof File)
    const single = formData.get('file')
    const files = [...multi, ...(single instanceof File ? [single] : [])]
    if (!files?.length) {
      return NextResponse.json({ error: 'Dosya yok' }, { status: 400 })
    }

    const results: { originalName: string; url: string; name: string }[] = []

    for (const file of files) {
      if (!(file instanceof File)) continue
      const ext = (path.extname(file.name) || '').toLowerCase()
      const mime = (file.type || '').toLowerCase()
      const hasAllowedMime = ALLOWED_TYPES.includes(mime) || mime.startsWith('image/')
      const hasAllowedExtension = ALLOWED_EXTENSIONS.has(ext)
      if (!hasAllowedMime && !hasAllowedExtension) {
        return NextResponse.json(
          { error: `Desteklenmeyen format: ${file.name}. Görsel, PDF, Word, Excel veya TXT yükleyin.` },
          { status: 400 }
        )
      }
      if (file.size > MAX_SIZE) {
        return NextResponse.json(
          { error: `Dosya çok büyük: ${file.name}. Maks 10MB.` },
          { status: 400 }
        )
      }
      const safeExt = ext || '.jpg'
      const name = `db_${randomUUID()}${safeExt}`
      const bytes = await file.arrayBuffer()
      const content = Buffer.from(bytes)
      await prisma.storedMedia.create({
        data: {
          mediaKey: name,
          originalName: file.name,
          mimeType: mime || 'application/octet-stream',
          size: file.size,
          content,
        },
      })
      const url = `/api/media/${encodeURIComponent(name)}`
      results.push({ originalName: file.name, url, name })
    }

    return NextResponse.json({ files: results })
  } catch (err) {
    console.error('Upload error:', err)
    return NextResponse.json({ error: 'Yükleme hatası' }, { status: 500 })
  }
}
