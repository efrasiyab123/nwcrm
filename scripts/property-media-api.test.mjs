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

const owner = (await ok('/api/customers', { adSoyad: `Media owner ${suffix}`, telefon: `+905${String(suffix).slice(-9)}`, tip: 'Malik' })).customer
assert.ok(owner.roles.includes('OWNER'))
const created = (
  await ok('/api/properties', {
    name: `Media test ${suffix}`,
    ownerCustomerId: owner.id,
    ownerName: 'PRIVATE_OWNER_SENTINEL',
    ownerPhone: 'PRIVATE_PHONE_SENTINEL',
    agentComment: 'PRIVATE_NOTE_SENTINEL',
    financialNote: 'PRIVATE_FINANCE_SENTINEL',
    imageUrls: ['a.jpg', 'b.jpg', 'c.jpg'],
    coverPhotoName: 'a.jpg',
    promoVideo: 'https://youtu.be/dQw4w9WgXcQ?si=test',
    currency: 'USD',
    price: 100,
    extra: { tenantPhone: 'PRIVATE_TENANT_SENTINEL' },
  })
).property
const id = created.id
assert.equal(created.ownerCustomerId, owner.id)
assert.equal(created.promoVideo, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
await ok(
  `/api/properties/${id}`,
  { imageUrls: ['c.jpg', 'a.jpg', 'b.jpg'], coverPhotoName: 'a.jpg', promoVideo: 'https://www.instagram.com/reel/ABC_123/?igsh=test' },
  'PUT',
)
const saved = await ok(`/api/properties/${id}`)
assert.deepEqual(saved.extra.imageUrls, ['c.jpg', 'a.jpg', 'b.jpg'])
assert.equal(saved.mainimage, 'a.jpg')
assert.equal(saved.promoVideo, 'https://www.instagram.com/reel/ABC_123/')
assert.equal((await req(`/api/properties/${id}`, { promoVideo: 'javascript:alert(1)' }, 'PUT')).status, 400)
assert.equal((await req(`/api/properties/${id}`, { ownerCustomerId: 'does-not-exist' }, 'PUT')).status, 403)
assert.equal((await ok(`/api/properties/${id}`)).ownerCustomerId, owner.id)
const presentation = await ok(`/property/details/${id}`)
const internal = await ok(`/property/details/${id}?view=internal`)
for (const token of [
  'PRIVATE_OWNER_SENTINEL',
  'PRIVATE_PHONE_SENTINEL',
  'PRIVATE_NOTE_SENTINEL',
  'PRIVATE_FINANCE_SENTINEL',
  'PRIVATE_TENANT_SENTINEL',
]) {
  assert.ok(!presentation.includes(token), `Presentation leaked ${token}`)
  assert.ok(internal.includes(token), `Internal view missing ${token}`)
}
assert.ok(presentation.includes('Tüm bilgileri göster'))
assert.ok(internal.includes('Sunum moduna geç'))
assert.ok(!internal.includes('Element type is invalid'))
console.log('PASS owner creation/link, photo reorder/cover, video persistence/validation, presentation privacy and internal details')
console.log(`LOCAL_TEST_PROPERTY=${id}`)
