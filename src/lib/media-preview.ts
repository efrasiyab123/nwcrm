import sharp from 'sharp'

// Bound both decoded-image concurrency and retained thumbnail memory.
const cache = new Map<string, Buffer>()
let cacheBytes = 0
let active = 0
const waiting: (() => void)[] = []
const pending = new Map<string, Promise<Buffer>>()
const MAX_CACHE_BYTES = 16 * 1024 * 1024

export function mediaPreview(key: string, width: 320 | 1280, load: () => Promise<Uint8Array>): Promise<Buffer> {
  const id = `${key}:${width}`
  const cached = cache.get(id)
  if (cached) return Promise.resolve(cached)
  const existing = pending.get(id)
  if (existing) return existing
  const job = (async () => {
    if (active >= 2) await new Promise<void>((resolve) => waiting.push(resolve))
    else active++
    try {
      const bytes = await load()
      const result = await sharp(bytes)
        .rotate()
        .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer()
      while (cacheBytes + result.length > MAX_CACHE_BYTES && cache.size) {
        const first = cache.keys().next().value!
        cacheBytes -= cache.get(first)!.length
        cache.delete(first)
      }
      if (result.length <= MAX_CACHE_BYTES) {
        cache.set(id, result)
        cacheBytes += result.length
      }
      return result
    } finally {
      const next = waiting.shift()
      if (next) next()
      else active--
    }
  })()
  pending.set(id, job)
  void job.finally(() => pending.delete(id)).catch(() => {})
  return job
}
