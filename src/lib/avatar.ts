/** Uploaded filenames and legacy upload paths share one canonical URL. */
export function avatarSource(value?: string | null): string | null {
  const source = value?.trim()
  if (!source) return null
  if (/^https?:\/\//i.test(source)) return source
  const mediaKey = source.replace(/^(\/?uploads\/)+/, '')
  if (/^db_[a-zA-Z0-9_-]+\.[a-z0-9]+$/i.test(mediaKey)) return `/api/media/${mediaKey}`
  if (source.startsWith('/')) return source
  return `/uploads/${source.replace(/^(uploads\/)+/, '')}`
}
