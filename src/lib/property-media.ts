import { canonicalMediaKey, parseExtraImageUrlRefs } from './mediaRef'

export function orderedPropertyImages(images: { url: string }[], extra: unknown, cover?: string | null): string[] {
  const saved = parseExtraImageUrlRefs(extra)
  const refs = saved.length ? [...saved, ...images.map((i) => i.url), cover] : [cover, ...images.map((i) => i.url)]
  const seen = new Set<string>()
  return refs.filter((ref): ref is string => {
    if (!ref?.trim()) return false
    const key = canonicalMediaKey(ref) || ref
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function propertyVideo(value: unknown): { kind: 'file' | 'youtube' | 'instagram'; ref: string; embed?: string } | null {
  if (value == null || value === '') return null
  if (typeof value !== 'string') throw new Error('Geçersiz video')
  const ref = value.trim()
  if (!ref) return null
  if (/^(?:\/api\/media\/|\/uploads\/)?[a-zA-Z0-9_\-.]+\.(mp4|webm|mov|m4v)$/i.test(ref)) return { kind: 'file', ref }
  let url: URL
  try {
    url = new URL(ref)
  } catch {
    throw new Error('Video yükleyin veya geçerli YouTube / Instagram bağlantısı girin')
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Video bağlantısı güvenli HTTPS adresi olmalı')
  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  if (['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    const id = host === 'youtu.be' ? parts[0] : ['shorts', 'embed', 'live'].includes(parts[0]) ? parts[1] : url.searchParams.get('v')
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error('Belirli bir YouTube videosunun bağlantısını girin')
    return { kind: 'youtube', ref: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube-nocookie.com/embed/${id}` }
  }
  if (host === 'instagram.com' && ['p', 'reel', 'reels', 'tv'].includes(parts[0]) && /^[A-Za-z0-9_-]+$/.test(parts[1] || ''))
    return { kind: 'instagram', ref: `https://www.instagram.com/${parts[0]}/${parts[1]}/` }
  throw new Error('Yalnızca YouTube video veya Instagram gönderi / Reels bağlantısı destekleniyor')
}
