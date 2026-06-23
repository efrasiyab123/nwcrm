import path from 'path'
import sharp from 'sharp'

const MAX_WIDTH: Record<string, number> = {
  COVER_PHOTO: 1100,
  PHOTO: 800,
  SIGNATURE_STAMP: 1000,
  FLOOR_PLAN: 1200,
  SATELLITE: 1100,
  TAKBIS: 1200,
  IMAR: 1200,
  TAPU: 1200,
  OTHER: 1200,
}

const DEFAULT_MAX_WIDTH = 1100

/** Görsel boyutları — sayfa akışı hesabı için */
export async function getImageDimensions(buffer: Buffer): Promise<{ width: number; height: number }> {
  try {
    const meta = await sharp(buffer).metadata()
    return { width: meta.width ?? 1100, height: meta.height ?? 800 }
  } catch {
    return { width: 1100, height: 800 }
  }
}

/** PDF için küçültülmüş JPEG buffer — büyük fotoğraflarda donmayı önler */
export async function prepareImageForPdf(
  filePath: string,
  mimeType: string,
  documentType?: string
): Promise<Buffer | null> {
  if (!mimeType.startsWith('image/')) return null
  const abs = path.isAbsolute(filePath) ? filePath : path.join(process.cwd(), filePath)
  const maxWidth = MAX_WIDTH[documentType ?? ''] ?? DEFAULT_MAX_WIDTH
  try {
    return await sharp(abs)
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer()
  } catch {
    return null
  }
}
