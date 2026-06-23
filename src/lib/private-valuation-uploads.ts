import { accessSync } from 'fs'
import path from 'path'

/**
 * Özel ekspertiz dosyaları — Docker'da `nwcrm_uploads:/app/public/uploads` volume ile kalıcı.
 * Eski `uploads/private-valuations` yolları da okuma sırasında denenir.
 */
export const PRIVATE_VALUATION_UPLOAD_DIR = path.join(
  process.cwd(),
  'public',
  'uploads',
  'private-valuations'
)

const LEGACY_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'private-valuations')

/** DB'ye yazılacak göreli yol — platformdan bağımsız (/) */
export function toStoredRelativePath(absolutePath: string): string {
  return path.relative(process.cwd(), absolutePath).split(path.sep).join('/')
}

/** Kayıtlı göreli yolu mutlak dosya yoluna çöz */
export function resolvePrivateValuationFilePath(storedPath: string): string | null {
  if (!storedPath?.trim()) return null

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
