import { accessSync } from 'fs'
import { readFile } from 'fs/promises'
import path from 'path'

/**
 * Özel ekspertiz dosyaları — birincil depolama DB (`fileData`).
 * Eski disk yolları okuma sırasında fallback olarak denenir.
 */
export const PRIVATE_VALUATION_UPLOAD_DIR = path.join(
  process.cwd(),
  'public',
  'uploads',
  'private-valuations'
)

const LEGACY_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'private-valuations')

/** Yeni kayıtlarda disk path yerine kullanılan marker */
export const DB_FILE_PATH_PREFIX = 'db:'

export function toDbStoredPath(fileName: string): string {
  return `${DB_FILE_PATH_PREFIX}${fileName}`
}

/** DB'ye yazılacak göreli yol — platformdan bağımsız (/) */
export function toStoredRelativePath(absolutePath: string): string {
  return path.relative(process.cwd(), absolutePath).split(path.sep).join('/')
}

export type PrivateValuationFileSource = {
  filePath: string
  fileData?: Buffer | Uint8Array | null
}

/** Önce DB blob, yoksa disk */
export async function readPrivateValuationDocumentBytes(
  doc: PrivateValuationFileSource
): Promise<Buffer | null> {
  if (doc.fileData != null && doc.fileData.length > 0) {
    return Buffer.isBuffer(doc.fileData) ? doc.fileData : Buffer.from(doc.fileData)
  }
  if (!doc.filePath || doc.filePath.startsWith(DB_FILE_PATH_PREFIX)) {
    return null
  }
  const abs = resolvePrivateValuationFilePath(doc.filePath)
  if (!abs) return null
  try {
    return await readFile(abs)
  } catch {
    return null
  }
}

/** Kayıtlı göreli yolu mutlak dosya yoluna çöz */
export function resolvePrivateValuationFilePath(storedPath: string): string | null {
  if (!storedPath?.trim()) return null
  if (storedPath.startsWith(DB_FILE_PATH_PREFIX)) return null

  const normalized = storedPath.replace(/\\/g, '/').trim()
  const fileName = path.posix.basename(normalized)

  const candidates: string[] = []
  if (path.isAbsolute(storedPath)) {
    candidates.push(path.normalize(storedPath))
  } else {
    candidates.push(path.join(process.cwd(), ...normalized.split('/')))
  }
  candidates.push(
    path.join(PRIVATE_VALUATION_UPLOAD_DIR, fileName),
    path.join(LEGACY_UPLOAD_DIR, fileName),
    path.join(process.cwd(), 'public', 'uploads', 'private-valuations', fileName),
    path.join(process.cwd(), 'uploads', 'private-valuations', fileName)
  )

  const seen = new Set<string>()
  for (const candidate of candidates) {
    const key = path.normalize(candidate)
    if (seen.has(key)) continue
    seen.add(key)
    try {
      accessSync(key)
      return key
    } catch {
      /* try next */
    }
  }
  return null
}
