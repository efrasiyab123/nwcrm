import { NextRequest, NextResponse } from 'next/server'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { PRIVATE_MEDIA_PREFIX, encryptPrivateMedia } from '@/lib/private-media'

export const maxDuration = 600
export const dynamic = 'force-dynamic'

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/pjpeg',
  'image/jfif',
  'image/png',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/heic',
  'image/heif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
]

/** Arayüz (Dropzone) ile aynı: telefon kamerası / ham JPEG için yeterli üst sınır */
const MAX_SIZE = 25 * 1024 * 1024 // 25MB
const MAX_VIDEO_SIZE = 500 * 1024 * 1024 // 500MB tanıtım videosu

/** Bu boyutun üstündeki raster görselleri yeniden ölçekleyip JPEG'e indir (DB ve tarayıcı uyumu) */
const LARGE_IMAGE_BYTES = 10 * 1024 * 1024 // 10MB

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.jfif',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.heic',
  '.heif',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.txt',
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
])

function isVideoFile(ext: string, mime: string) {
  return mime.startsWith('video/') || ['.mp4', '.webm', '.mov', '.m4v'].includes(ext)
}

function isHeifFamily(ext: string, mime: string) {
  return (
    ext === '.heic' ||
    ext === '.heif' ||
    mime === 'image/heic' ||
    mime === 'image/heif'
  )
}

function looksLikeRasterPhoto(ext: string, mime: string) {
  if (mime.startsWith('image/')) {
    if (mime === 'image/gif') return false
    return true
  }
  return ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.heic', '.heif'].includes(ext)
}

async function prepareStoredImage(
  bytes: Buffer,
  ext: string,
  mime: string,
  fileSize: number
): Promise<{ buffer: Buffer; ext: string; mime: string }> {
  const heif = isHeifFamily(ext, mime)
  const large = fileSize > LARGE_IMAGE_BYTES && looksLikeRasterPhoto(ext, mime)

  if (!heif && !large) {
    return { buffer: bytes, ext: ext || '.jpg', mime: mime || 'application/octet-stream' }
  }

  try {
    const sharp = (await import('sharp')).default
    let pipeline = sharp(bytes).rotate()
    pipeline = pipeline.resize({
      width: 4096,
      height: 4096,
      fit: 'inside',
      withoutEnlargement: true,
    })
    const out = await pipeline.jpeg({ quality: heif ? 88 : 82 }).toBuffer()
    return { buffer: out, ext: '.jpg', mime: 'image/jpeg' }
  } catch (err) {
    console.error('Sharp image normalize error:', err)
    throw new Error(
      heif
        ? 'HEIC/HEIF dönüştürülemedi. Fotoğrafı JPEG olarak dışa aktarıp tekrar deneyin.'
        : 'Büyük görsel işlenemedi. Daha küçük bir dosya deneyin.'
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    // Private documents (deeds, ID copies, contracts) are encrypted and tied to the uploader.
    const isPrivate = formData.get('private') === '1'
    const uploader = isPrivate ? await currentAccess(req) : null
    if (isPrivate && !uploader) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const multi = formData.getAll('files').filter((f): f is File => f instanceof File)
    const single = formData.get('file')
    const files = [...multi, ...(single instanceof File ? [single] : [])]
    if (!files?.length) {
      return NextResponse.json({ error: 'Dosya yok' }, { status: 400 })
    }

    const results: { originalName: string; url: string; name: string }[] = []
    const legacyDir = path.join(process.cwd(), 'public', 'uploads')

    for (const file of files) {
      if (!(file instanceof File)) continue
      const ext = (path.extname(file.name) || '').toLowerCase()
      const mime = (file.type || '').toLowerCase()
      const isVideo = isVideoFile(ext, mime)
      const hasAllowedMime =
        ALLOWED_TYPES.includes(mime) || mime.startsWith('image/') || mime.startsWith('video/')
      const hasAllowedExtension = ALLOWED_EXTENSIONS.has(ext)
      if (!hasAllowedMime && !hasAllowedExtension) {
        return NextResponse.json(
          {
            error: `Desteklenmeyen format: ${file.name}. Görsel, video (MP4/WebM/MOV), PDF, Word, Excel veya TXT yükleyin.`,
          },
          { status: 400 }
        )
      }
      const sizeLimit = isVideo ? MAX_VIDEO_SIZE : MAX_SIZE
      if (file.size > sizeLimit) {
        return NextResponse.json(
          {
            error: `Dosya çok büyük: ${file.name}. Maks ${Math.round(sizeLimit / (1024 * 1024))}MB.`,
          },
          { status: 400 }
        )
      }
      let safeExt = ext || '.jpg'
      let mimeOut = mime || 'application/octet-stream'
      const bytes = Buffer.from(await file.arrayBuffer())

      let content: Buffer
      try {
        if (isVideo) {
          content = bytes
          safeExt = ext || '.mp4'
          mimeOut = mime || 'video/mp4'
        } else if (looksLikeRasterPhoto(ext, mime) || isHeifFamily(ext, mime)) {
          const prepared = await prepareStoredImage(bytes, ext, mime, file.size)
          content = prepared.buffer
          safeExt = prepared.ext
          mimeOut = prepared.mime
        } else {
          content = bytes
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Dosya işlenemedi'
        return NextResponse.json({ error: msg }, { status: 400 })
      }

      if (content.length > sizeLimit) {
        return NextResponse.json(
          {
            error: `İşlendikten sonra dosya hâlâ çok büyük: ${file.name}. Maks ${Math.round(sizeLimit / (1024 * 1024))}MB.`,
          },
          { status: 400 }
        )
      }

      if (isPrivate && uploader) {
        const privateName = `${PRIVATE_MEDIA_PREFIX}${randomUUID()}${safeExt}`
        await prisma.storedMedia.create({
          data: {
            mediaKey: privateName,
            originalName: file.name,
            mimeType: mimeOut || 'application/octet-stream',
            size: content.length,
            content: new Uint8Array(encryptPrivateMedia(content, privateName)),
            ownerUserId: uploader.id,
          },
        })
        // No disk fallback here: an unencrypted copy under /public would defeat the purpose.
        results.push({ originalName: file.name, url: `/api/media/${encodeURIComponent(privateName)}`, name: privateName })
        continue
      }
      const name = `db_${randomUUID()}${safeExt}`
      try {
        await prisma.storedMedia.create({
          data: {
            mediaKey: name,
            originalName: file.name,
            mimeType: mimeOut || 'application/octet-stream',
            size: content.length,
            content,
          },
        })
        const url = `/api/media/${encodeURIComponent(name)}`
        results.push({ originalName: file.name, url, name })
      } catch (error) {
        const legacyName = `${randomUUID()}${safeExt}`
        await mkdir(legacyDir, { recursive: true })
        await writeFile(path.join(legacyDir, legacyName), content)
        results.push({ originalName: file.name, url: `/uploads/${legacyName}`, name: legacyName })
        console.warn('StoredMedia unavailable, upload saved to /public/uploads fallback:', error)
      }
    }

    return NextResponse.json({ files: results })
  } catch (err) {
    console.error('Upload error:', err)
    return NextResponse.json({ error: 'Yükleme hatası' }, { status: 500 })
  }
}
