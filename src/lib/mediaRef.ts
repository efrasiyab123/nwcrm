export function normalizeMediaRef(value: string | null | undefined): string | null {
  if (!value) return null
  const raw = value.trim()
  if (!raw) return null
  return raw.split('?')[0].split('#')[0]
}

export function isDbMediaKey(value: string | null | undefined): boolean {
  const normalized = normalizeMediaRef(value)
  return Boolean(normalized && normalized.startsWith('db_'))
}

export function resolveMediaUrl(value: string | null | undefined): string | null {
  const normalized = normalizeMediaRef(value)
  if (!normalized) return null

  if (normalized.startsWith('http://') || normalized.startsWith('https://')) return normalized
  if (normalized.startsWith('/api/media/') || normalized.startsWith('/uploads/')) return normalized
  if (normalized.startsWith('/')) return normalized

  if (isDbMediaKey(normalized)) {
    return `/api/media/${encodeURIComponent(normalized)}`
  }

  return `/uploads/${encodeURIComponent(normalized)}`
}

export function isManagedMediaUrl(value: string | null | undefined): boolean {
  const normalized = normalizeMediaRef(value)
  return Boolean(normalized && (normalized.startsWith('/uploads/') || normalized.startsWith('/api/media/')))
}

/** Authenticated media stays on its own endpoint; originals are never overwritten. */
export function resolvePhotoPreview(value: string | null | undefined, width: 320 | 1280 = 320): string | null {
  const url = resolveMediaUrl(value)
  return url?.startsWith('/api/media/') ? `${url}?w=${width}` : url
}

/** Same physical file may be stored as `db_x.jpg` or `/api/media/db_x.jpg` — use for de-duplication. */
export function canonicalMediaKey(ref: string | null | undefined): string | null {
  const n = normalizeMediaRef(ref)
  if (!n) return null
  try {
    const decoded = decodeURIComponent(n)
    const tail = decoded.split(/[/\\]/).pop()
    return tail ? tail.trim() : null
  } catch {
    const tail = n.split(/[/\\]/).pop()
    return tail ? tail.trim() : null
  }
}

/** `extra.imageUrls`: dizi, JSON string veya virgüllü metin olabilir (DB / eski kayıtlar). */
export function parseExtraImageUrlRefs(extra: unknown): string[] {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) {
    if (Array.isArray(extra)) return normalizeImageUrlListRaw(extra)
    return []
  }
  return normalizeImageUrlListRaw((extra as Record<string, unknown>).imageUrls)
}

function normalizeImageUrlListRaw(raw: unknown): string[] {
  if (raw == null) return []
  if (Array.isArray(raw)) {
    return raw.map((x) => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : '')).filter(Boolean)
  }
  if (typeof raw === 'string') {
    const t = raw.trim()
    if (!t) return []
    if (t.startsWith('[')) {
      try {
        const p = JSON.parse(t) as unknown
        if (Array.isArray(p)) return normalizeImageUrlListRaw(p)
      } catch {
        /* ignore */
      }
    }
    if (t.includes(','))
      return t
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    return [t]
  }
  return []
}
