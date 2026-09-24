// Run against scripts/crm-test-database.mjs and an isolated dev server on port 3002.
import assert from 'node:assert/strict'
import { Client } from 'pg'
const base = 'http://localhost:3002'
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
const suffix = Date.now().toString()
const own = `followup-own-${suffix}`,
  other = `followup-other-${suffix}`,
  member = `followup-member-${suffix}`
let cookies = {}
function remember(r) {
  for (const cookie of r.headers.getSetCookie()) {
    const pair = cookie.split(';')[0]
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
}
async function request(path, body, method = body ? 'POST' : 'GET') {
  const r = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(90000),
  })
  remember(r)
  return { status: r.status, data: await r.json() }
}
async function ok(path, body, method) {
  const r = await request(path, body, method)
  assert.equal(r.status, 200, JSON.stringify(r.data))
  return r.data
}
async function login(email) {
  cookies = {}
  const csrf = await ok('/api/auth/csrf')
  const r = await fetch(base + '/api/auth/callback/credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
    body: new URLSearchParams({ csrfToken: csrf.csrfToken, email, password: 'LocalDemo!2026', json: 'true' }),
  })
  remember(r)
  assert.equal((await ok('/api/auth/session')).user.email, email)
}
try {
  assert.equal((await request('/api/crm/customer-followups')).status, 401)
  await db.query(
    `INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") SELECT $1,$2,"passwordHash",'Danisman',true,NOW() FROM "User" WHERE id='demo-agent'`,
    [member, `${member}@example.test`],
  )
  for (const [id, advisor] of [
    [own, member],
    [other, 'demo-agent'],
  ])
    await db.query(
      `INSERT INTO "Customer" (id,"adSoyad","advisorId",telefon,email,"createdAt","updatedAt") VALUES ($1,$2,$3,'05000000000','test@example.test',NOW()-INTERVAL '4 days',NOW())`,
      [id, id, advisor],
    )
  await login(`${member}@example.test`)
  let items = (await ok('/api/crm/customer-followups')).items
  assert(items.some((i) => i.id === own && i.status === 'due'))
  assert(!items.some((i) => i.id === other))
  assert.equal(
    (await request('/api/crm/customer-followups', { customerId: other, action: 'CLOSE', version: null, note: 'No access' }, 'PATCH')).status,
    403,
  )
  assert.equal((await request('/api/crm/customer-followups', { customerId: own, action: 'CLOSE', version: null, note: ' ' }, 'PATCH')).status, 400)
  await ok('/api/crm/customer-followups', { customerId: own, action: 'CLOSE', version: null, note: 'Alımdan vazgeçti' }, 'PATCH')
  let item = (await ok(`/api/crm/customer-followups?customerId=${own}`)).items[0]
  assert.equal(item.status, 'closed')
  assert.equal((await request('/api/crm/customer-followups', { customerId: own, action: 'REOPEN', version: null }, 'PATCH')).status, 409)
  await ok('/api/crm/customer-followups', { customerId: own, action: 'REOPEN', version: item.version }, 'PATCH')
  item = (await ok(`/api/crm/customer-followups?customerId=${own}`)).items[0]
  assert.equal(item.status, 'due')
  assert((await ok('/api/notifications')).items.some((i) => i.type === 'customer-followup'))
  assert.equal(
    (await request('/api/crm/customer-followups', { customerId: own, action: 'SNOOZE', version: item.version, dueAt: 'bad' }, 'PATCH')).status,
    400,
  )
  await ok(
    '/api/crm/customer-followups',
    { customerId: own, action: 'SNOOZE', version: item.version, dueAt: new Date(Date.now() + 86400000).toISOString(), note: 'Yarın aranacak' },
    'PATCH',
  )
  assert.equal((await ok(`/api/crm/customer-followups?customerId=${own}`)).items[0].status, 'upcoming')
  assert(!(await ok('/api/notifications')).items.some((i) => i.type === 'customer-followup'))
  assert.equal((await db.query('SELECT count(*)::int AS n FROM "Customer" WHERE id=$1', [own])).rows[0].n, 1)
  assert.equal((await db.query('SELECT count(*)::int AS n FROM "PersonnelActionLog" WHERE "entityId"=$1', [own])).rows[0].n, 3)
  console.log('PASS advisor isolation, closure, reopen, stale-write protection, snooze, reminders and audit history')
  await login('demo@nwcrm.local')
  items = (await ok('/api/crm/customer-followups')).items
  assert(items.some((i) => i.id === own) && items.some((i) => i.id === other))
  const upload = new FormData()
  upload.append(
    'files',
    new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1ZkAAAAASUVORK5CYII=', 'base64')], {
      type: 'image/png',
    }),
    'avatar.png',
  )
  const response = await fetch(base + '/api/upload', {
    method: 'POST',
    headers: {
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
    body: upload,
  })
  assert.equal(response.status, 200)
  const filename = (await response.json()).files[0].name
  await ok('/api/profile', { avatar: filename, firstName: 'Test', lastName: null }, 'PATCH')
  const csrf = (await ok('/api/auth/csrf')).csrfToken
  let session = await ok('/api/auth/session', { csrfToken: csrf, data: {} })
  assert.equal(session.user.image, `/api/media/${filename}`)
  assert.equal(session.user.name, 'Test')
  assert.equal(
    (
      await fetch(base + session.user.image, {
        headers: {
          cookie: Object.entries(cookies)
            .map(([k, v]) => `${k}=${v}`)
            .join('; '),
        },
      })
    ).status,
    200,
  )
  assert.equal((await request('/api/profile', { birthDate: '2026-02-31' }, 'PATCH')).status, 400)
  assert.equal((await request('/api/profile', { avatar: '../../secrets' }, 'PATCH')).status, 400)
  await ok('/api/profile', { avatar: null }, 'PATCH')
  session = await ok('/api/auth/session', { csrfToken: csrf, data: { image: 'forged', role: 'SuperAdmin' } })
  assert.equal(session.user.image, undefined)
  assert.equal(session.user.role, 'Admin')
  console.log('PASS manager visibility, real image upload/read, session refresh/removal and profile validation')
} finally {
  await db.end()
}
