import { readFile } from 'fs/promises'
import path from 'path'
import sharp from 'sharp'
import { resolvePrivateValuationFilePath } from './private-valuation-uploads'

const MAX_WIDTH: Record<string, number> = {
  COVER_PHOTO: 1100,
  PHOTO: 800,
  EMSAL_PHOTO: 700,
  INSPECTION_SELFIE: 900,
  EXPERT_CREDENTIAL_SUPERVISOR: 1000,
  EXPERT_CREDENTIAL_VALUER: 1000,
  SIGNATURE_STAMP: 1000,
  FLOOR_PLAN: 1200,
  SATELLITE: 1100,
  TAKBIS: 1200,
  IMAR: 1200,
  TAPU: 1200,
  OTHER: 1200,
}

const DEFAULT_MAX_WIDTH = 1100

const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
}

function inferImageMime(mimeType: string, filePath: string): string | null {
  const mime = (mimeType || '').toLowerCase().trim()
  if (mime.startsWith('image/')) return mime
  const ext = path.extname(filePath).toLowerCase()
  return EXT_MIME[ext] ?? null
}

async function resizeForPdf(input: Buffer | string, maxWidth: number): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: maxWidth, withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer()
}

/** Görsel boyutları — sayfa akışı hesabı için */
export async function getImageDimensions(buffer: Buffer): Promise<{ width: number; height: number }> {
  try {
    const meta = await sharp(buffer).metadata()
    return { width: meta.width ?? 1100, height: meta.height ?? 800 }
  } catch {
    return { width: 1100, height: 800 }
  }
}

function toBuffer(data: Buffer | Uint8Array): Buffer {
  return Buffer.isBuffer(data) ? data : Buffer.from(data)
}

/** PDF için küçültülmüş JPEG buffer — önce fileData, yoksa disk */
export async function prepareImageForPdf(
  filePath: string,
  mimeType: string,
  documentType?: string,
  fileData?: Buffer | Uint8Array | null
): Promise<Buffer | null> {
  const maxWidth = MAX_WIDTH[documentType ?? ''] ?? DEFAULT_MAX_WIDTH
  const effectiveMime = inferImageMime(mimeType, filePath)
  if (!effectiveMime) return null

  if (fileData != null && fileData.length > 0) {
    const raw = toBuffer(fileData)
    try {
      return await resizeForPdf(raw, maxWidth)
    } catch (err) {
      console.warn('[pdf] sharp(db buffer) failed, using raw bytes:', err)
      return raw
    }
  }

  const abs = resolvePrivateValuationFilePath(filePath)
  if (!abs) {
    console.warn('[pdf] image file not found:', filePath)
    return null
  }

  try {
    return await resizeForPdf(abs, maxWidth)
  } catch (err) {
    console.warn('[pdf] sharp(file) failed, trying buffer fallback:', abs, err)
    try {
      const raw = await readFile(abs)
      return await resizeForPdf(raw, maxWidth)
    } catch (err2) {
      console.warn('[pdf] sharp(buffer) failed, using raw file:', abs, err2)
      try {
        return await readFile(abs)
      } catch {
        return null
      }
    }
  }
}
