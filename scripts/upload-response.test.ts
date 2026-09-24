import test from 'node:test'
import assert from 'node:assert/strict'
import { parseUploadResponse, uploadPhotoSequence } from '../src/lib/uploadWithProgress'

test('HTML proxy failures retain their HTTP status, and malformed successes fail', () => {
  for (const status of [413, 502, 503, 504]) assert.throws(() => parseUploadResponse(status, '<html>Error</html>'), new RegExp(`HTTP ${status}`))
  assert.throws(() => parseUploadResponse(200, '<html>Login</html>', 'https://crm.example/auth/sign-in'), /401/)
  for (const body of ['null', '{}', '{"files":[]}', '{"files":[{}]}', '<html>error</html>'])
    assert.throws(() => parseUploadResponse(200, body), /HTTP 200/)
  assert.deepEqual(parseUploadResponse(200, '{"files":[{"name":"a.jpg","url":"/a.jpg"}]}').files[0].name, 'a.jpg')
})

test('35 photos use 35 one-file requests; failed upload retains successes and stops the queue', async () => {
  const original = globalThis.XMLHttpRequest
  let sent = 0,
    active = 0,
    peak = 0,
    failAt = -1
  class FakeXHR {
    upload = { addEventListener() {} }
    listeners: Record<string, () => void> = {}
    status = 200
    responseText = ''
    responseURL = '/api/upload'
    timeout = 0
    addEventListener(name: string, callback: () => void) {
      this.listeners[name] = callback
    }
    open() {}
    send(form: FormData) {
      assert.equal(form.getAll('files').length, 1)
      const index = sent++
      active++
      peak = Math.max(peak, active)
      setTimeout(() => {
        active--
        this.status = index === failAt ? 413 : 200
        this.responseText =
          this.status === 413 ? '<html>too large</html>' : JSON.stringify({ files: [{ name: `${index}.jpg`, url: `/${index}.jpg` }] })
        this.listeners.load()
      }, 1)
    }
  }
  globalThis.XMLHttpRequest = FakeXHR as unknown as typeof XMLHttpRequest
  try {
    const files = Array.from({ length: 35 }, (_, index) => new File(['test'], `${index}.jpg`, { type: 'image/jpeg' }))
    const completed: string[] = []
    await uploadPhotoSequence(
      files,
      () => {},
      (file) => completed.push(file.name),
    )
    assert.equal(sent, 35)
    assert.equal(peak, 1)
    assert.equal(completed.length, 35)
    sent = 0
    failAt = 6
    completed.length = 0
    await assert.rejects(
      uploadPhotoSequence(
        files,
        () => {},
        (file) => completed.push(file.name),
      ),
      /7\/35 · 6.jpg:.*HTTP 413/,
    )
    assert.equal(sent, 7)
    assert.equal(completed.length, 6)
  } finally {
    globalThis.XMLHttpRequest = original
  }
})
