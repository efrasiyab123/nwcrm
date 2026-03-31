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
