import assert from 'node:assert/strict'
import test from 'node:test'
import { orderedPropertyImages, propertyVideo } from '../src/lib/property-media'

test('saved photo order survives database order and an independent cover', () => {
  assert.deepEqual(orderedPropertyImages([{ url: 'a.jpg' }, { url: 'b.jpg' }], { imageUrls: ['b.jpg', 'a.jpg'] }, 'a.jpg'), ['b.jpg', 'a.jpg'])
  assert.deepEqual(orderedPropertyImages([{ url: 'b.jpg' }], null, 'a.jpg'), ['a.jpg', 'b.jpg'])
  assert.deepEqual(orderedPropertyImages([], { imageUrls: ['a.jpg', '/api/media/a.jpg'] }), ['a.jpg'])
})
test('video links retain the video id and reject unsafe or unrelated URLs', () => {
  assert.equal(propertyVideo('https://youtu.be/dQw4w9WgXcQ?si=test')?.ref, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  assert.equal(propertyVideo('https://www.instagram.com/reel/ABC_123/?igsh=test')?.ref, 'https://www.instagram.com/reel/ABC_123/')
  assert.equal(propertyVideo('db_example.mp4')?.kind, 'file')
  assert.equal(propertyVideo(null), null)
  for (const url of [
    'javascript:alert(1)',
    'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ',
    'https://user:secret@youtube.com/watch?v=dQw4w9WgXcQ',
    'http://youtu.be/dQw4w9WgXcQ',
    'https://youtube.com/',
    '../secret.mp4',
  ])
    assert.throws(() => propertyVideo(url))
})
