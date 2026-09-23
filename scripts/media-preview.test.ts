import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { mediaPreview } from '../src/lib/media-preview'
import { resolvePhotoPreview } from '../src/lib/mediaRef'

test('thumbnails preserve originals and coalesce repeated requests', async () => {
  const original = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#abc123' } })
    .jpeg()
    .toBuffer()
  let loads = 0
  const results = await Promise.all(
    Array.from({ length: 8 }, () =>
      mediaPreview('test-large', 320, async () => {
        loads++
        return original
      }),
    ),
  )
  assert.equal(loads, 1)
  const meta = await sharp(results[0]).metadata()
  assert.equal(meta.width, 320)
  assert.equal(meta.height, 240)
  assert.equal(meta.format, 'webp')
  assert.equal((await sharp(original).metadata()).width, 4000)
  assert.ok(results[0].length < original.length)
})
test('different images use at most two decoder slots, including after failure', async () => {
  const bytes = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#123456' } })
    .png()
    .toBuffer()
  let active = 0,
    peak = 0
  await Promise.all(
    Array.from({ length: 12 }, (_, i) =>
      mediaPreview(`queue-${i}`, 320, async () => {
        active++
        peak = Math.max(peak, active)
        await new Promise((resolve) => setTimeout(resolve, 5))
        active--
        return bytes
      }),
    ),
  )
  assert.ok(peak <= 2)
  await assert.rejects(mediaPreview('invalid', 320, async () => Buffer.from('invalid')))
  assert.ok((await mediaPreview('after-failure', 320, async () => bytes)).length)
})
test('preview URLs are stable and only resize managed database photos', () => {
  assert.equal(resolvePhotoPreview('db_test.jpg'), '/api/media/db_test.jpg?w=320')
  assert.equal(resolvePhotoPreview('db_test.jpg', 1280), '/api/media/db_test.jpg?w=1280')
  assert.equal(resolvePhotoPreview('/uploads/legacy.jpg'), '/uploads/legacy.jpg')
  assert.equal(resolvePhotoPreview('https://example.com/image.jpg'), 'https://example.com/image.jpg')
})
