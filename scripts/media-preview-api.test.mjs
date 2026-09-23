import sharp from 'sharp'
import assert from 'node:assert/strict'
const base = process.env.CRM_TEST_BASE_URL || 'http://localhost:3002'
assert.ok(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Only local test servers are allowed')
const suffix = Date.now()
let cookies = {}
async function req(path, body, method = body ? 'POST' : 'GET', anonymous = false) {
  const r = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(!anonymous
        ? {
            cookie: Object.entries(cookies)
              .map(([k, v]) => `${k}=${v}`)
              .join('; '),
          }
        : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90000),
  })
  for (const c of r.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
  const raw = await r.text()
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    data = raw
  }
  return { status: r.status, data }
}
async function ok(path, body, method) {
  const r = await req(path, body, method)
  assert.ok(r.status >= 200 && r.status < 300, `${path}: ${r.status} ${JSON.stringify(r.data)}`)
  return r.data
}
assert.equal((await req('/api/customers', null, 'GET', true)).status, 401)
assert.equal((await req('/api/users/demo-agent', { role: 'Admin' }, 'PATCH', true)).status, 401)
const csrf = (await ok('/api/auth/csrf')).csrfToken
const login = await fetch(base + '/api/auth/callback/credentials', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    cookie: Object.entries(cookies)
      .map(([k, v]) => `${k}=${v}`)
      .join('; '),
  },
  body: new URLSearchParams({ csrfToken: csrf, email: 'demo@nwcrm.local', password: 'LocalDemo!2026', json: 'true' }),
})
for (const c of login.headers.getSetCookie()) {
  const [pair] = c.split(';')
  const i = pair.indexOf('=')
  cookies[pair.slice(0, i)] = pair.slice(i + 1)
}
assert.equal((await ok('/api/auth/session')).user.email, 'demo@nwcrm.local')
console.log('PASS anonymous API access denied; authenticated session works')

const original = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: '#abc123' } })
  .jpeg()
  .toBuffer()
const form = new FormData()
form.append('files', new Blob([original], { type: 'image/jpeg' }), 'test-large.jpg')
const headers = {
  cookie: Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; '),
}
const uploaded = await fetch(base + '/api/upload', { method: 'POST', headers, body: form })
assert.equal(uploaded.status, 200)
const file = (await uploaded.json()).files[0]
const path = '/api/media/' + file.name + '?w=320'
const small = await fetch(base + path, { headers })
assert.equal(small.status, 200)
assert.equal(small.headers.get('content-type'), 'image/webp')
const bytes = Buffer.from(await small.arrayBuffer())
assert.equal((await sharp(bytes).metadata()).width, 320)
const etag = small.headers.get('etag')
assert.ok(etag)
const cached = await fetch(base + path, { headers: { ...headers, 'If-None-Match': etag } })
assert.equal(cached.status, 304)
const denied = await fetch(base + path, { headers: { 'If-None-Match': etag } })
assert.equal(denied.status, 403)
const full = await fetch(base + '/api/media/' + file.name, { headers })
assert.deepEqual(Buffer.from(await full.arrayBuffer()), original)
const property = (
  await ok('/api/properties', {
    name: 'Photo performance test',
    description: 'Local test',
    publishOnWebsite: false,
    imageUrls: ['db_missing_performance.jpg', file.name],
  })
).property
console.log(`PASS preview ${original.length} -> ${bytes.length} bytes; 304 and anonymous denial; original unchanged`)
console.log(`LOCAL_PROPERTY=${property.id}`)
