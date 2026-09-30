import assert from 'node:assert/strict'
import test from 'node:test'
import sharp from 'sharp'
import { prepareAssistantPhoto, AssistantPhotoError } from '../src/lib/assistant-photo'

const photo = (bytes: Buffer, name = 'photo.JPG', type = 'image/jpeg') => new File([new Uint8Array(bytes)], name, { type })

test('Valid JPEG contents work with uppercase, JFIF, absent and incorrect browser MIME labels', async () => {
  const bytes = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#c4d2ef' } }).jpeg().toBuffer()
  for (const [name, mime] of [['PHOTO.JPG', 'image/jpg'], ['photo.jfif', ''], ['image', 'application/octet-stream']]) {
    const output = await prepareAssistantPhoto(photo(bytes, name, mime))
    const meta = await sharp(output).metadata()
    assert.equal(meta.format, 'jpeg')
    assert.equal(meta.width, 80)
  }
})

test('48 MP phone JPEG rejected by old limit is resized successfully', async () => {
  const bytes = await sharp({ create: { width: 8000, height: 6000, channels: 3, background: '#c4d2ef' } }).jpeg().toBuffer()
  await assert.rejects(sharp(bytes, { limitInputPixels: 40_000_000 }).toBuffer(), /pixel limit/)
  const meta = await sharp(await prepareAssistantPhoto(photo(bytes))).metadata()
  assert.equal(meta.width, 2400)
  assert.equal(meta.height, 1800)
  assert.equal(meta.format, 'jpeg')
})

test('PNG and WebP are normalized to JPEG; EXIF orientation is applied', async () => {
  for (const format of ['png', 'webp'] as const) {
    const bytes = await sharp({ create: { width: 60, height: 80, channels: 3, background: '#fff' } }).toFormat(format).toBuffer()
    assert.equal((await sharp(await prepareAssistantPhoto(photo(bytes))).metadata()).format, 'jpeg')
  }
  const rotated = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#fff' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer()
  const meta = await sharp(await prepareAssistantPhoto(photo(rotated))).metadata()
  assert.equal(meta.width, 60)
  assert.equal(meta.height, 80)
})

test('Renamed text, empty files and oversized files stay rejected with specific errors', async () => {
  await assert.rejects(prepareAssistantPhoto(photo(Buffer.from('not an image'))), /içeriği okunamadı/)
  await assert.rejects(prepareAssistantPhoto(photo(Buffer.alloc(0))), /boş/)
  await assert.rejects(prepareAssistantPhoto({ size: 11 * 1024 * 1024, arrayBuffer: async () => { throw new Error('should not read') } }), /10 MB/)
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>')
  await assert.rejects(prepareAssistantPhoto(photo(svg)), AssistantPhotoError)
})
