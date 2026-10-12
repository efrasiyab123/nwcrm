import assert from 'node:assert/strict'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
// Dedicated local fixture database only. Never reads DATABASE_URL or production credentials.
const base = 'http://localhost:3002',
  suffix = Date.now()
let cookies = {}
async function req(path, body, method = body ? 'POST' : 'GET', headers = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(90000),
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text.slice(0, 200)
  }
  return { status: response.status, data }
}
async function ok(path, body, method) {
  const r = await req(path, body, method)
  assert.ok(r.status >= 200 && r.status < 300, `${path}: ${r.status} ${JSON.stringify(r.data)}`)
  return r.data
}
async function login(email) {
  cookies = {}
  const csrf = await fetch(base + '/api/auth/csrf')
  for (const c of csrf.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
  const token = (await csrf.json()).csrfToken
  const r = await fetch(base + '/api/auth/callback/credentials', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      cookie: Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join('; '),
    },
    body: new URLSearchParams({ csrfToken: token, email, password: 'LocalDemo!2026', json: 'true' }),
  })
  for (const c of r.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
  assert.equal((await ok('/api/auth/session')).user.email, email)
}
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
try {
  const uid = `scope-${suffix}`,
    cid = `scope-c-${suffix}`,
    pid = `scope-p-${suffix}`,
    email = `scope-${suffix}@example.test`
  await db.query('INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") VALUES ($1,$2,$3,\'User\',true,NOW())', [
    uid,
    email,
    await hash('LocalDemo!2026', 10),
  ])
  await db.query(
    'INSERT INTO "Customer" (id,"adSoyad",telefon,"advisorId",email,"updatedAt") VALUES ($1,\'Yetki testi müşterisi\',$2,$3,\'scope@example.test\',NOW())',
    [cid, `05${String(suffix).slice(-9)}`, uid],
  )
  await db.query(
    'INSERT INTO "Property" (id,title,type,"propertyType",status,currency,"uploadedById","portfolioAdvisorId","updatedAt") VALUES ($1,\'Yetki testi mülkü\',\'Satilik\',\'Daire\',\'Active\',\'TRY\',$2,$2,NOW())',
    [pid, uid],
  )
  await login(email)
  assert.equal((await req('/api/customers/demo-customer')).status, 200)
  assert.equal((await req('/api/properties/demo-property-1')).status, 200)
  assert.equal((await req('/property/details/demo-property-1')).status, 200)
  assert.equal((await req('/api/users/demo-agent', { role: 'User' }, 'PATCH')).status, 403)
  assert.equal((await req('/api/access-policy')).status, 403)
  assert.equal((await req('/api/crm/portal-memberships')).status, 403)
  assert.equal((await req('/api/finans/transactions')).status, 403)
  const workspace = await ok('/api/crm/workspace')
  assert.ok(workspace.customers.some((c) => c.id === 'demo-customer'))
  assert.ok(workspace.properties.some((p) => p.id === 'demo-property-1'))
  assert.ok(workspace.deals.every((d) => d.advisorId === uid))
  const own = await ok('/api/crm/workspace', { action: 'CREATE', customerId: cid, propertyId: pid })
  assert.equal(own.advisorId, uid)
  assert.equal(
    (
      await req('/api/crm/workspace', {
        action: 'CLOSE',
        id: own.id,
        updatedAt: own.updatedAt,
        closedById: uid,
        agreedPrice: 100000,
        commissionTotal: 1000,
        advisorShare: 400,
      })
    ).status,
    400,
  )
  assert.equal(
    (
      await req('/api/crm/workspace', { action: 'FOLLOW_UP', customerId: cid, dueDate: new Date().toISOString() }, 'POST', {
        origin: 'https://untrusted.example',
      })
    ).status,
    403,
  )
  console.log('PASS shared record visibility, private deal isolation, role escalation, portal/finance restrictions and cross-site rejection')
  await db.query('UPDATE "User" SET "isActive"=false WHERE id=$1', [uid])
  assert.equal((await req('/api/crm/workspace')).status, 401)
  await db.query('UPDATE "User" SET "isActive"=true WHERE id=$1', [uid])
  await login('demo@nwcrm.local')
  const supplied = `supply-${suffix}`
  await db.query(
    'INSERT INTO "CustomerPropertyOffer" (id,"customerId","createdById",title,"propertyType",city,status) VALUES ($1,$2,$3,\'Dönüşüm testi\',\'Arsa\',\'Konya\',\'AGREED\')',
    [supplied, cid, uid],
  )
  const converted = await ok('/api/crm/workspace', { action: 'CONVERT', id: supplied, advisorId: uid })
  assert.equal((await ok('/api/crm/workspace', { action: 'CONVERT', id: supplied, advisorId: uid })).propertyId, converted.propertyId)
  const draft = (await db.query('SELECT * FROM "Property" WHERE id=$1', [converted.propertyId])).rows[0]
  assert.equal(draft.status, 'Passive')
  assert.equal(draft.ownerCustomerId, cid)
  assert.equal(draft.uploadedById, 'demo-agent')
  assert.equal(draft.portfolioAdvisorId, uid)
  const share = await ok('/api/crm/workspace', { action: 'SHARE', customerId: cid, propertyIds: [pid] })
  const token = share.url.split('/').pop()
  const shared = (await db.query('SELECT id FROM "CrmSharedSelection" WHERE "customerId"=$1 ORDER BY "createdAt" DESC LIMIT 1', [cid])).rows[0]
  await ok('/api/crm/workspace', { action: 'REVOKE_SHARE', id: shared.id })
  assert.equal((await req('/api/public/selection/' + token)).status, 404)
  assert.equal((await req('/api/public/selection/' + token, { propertyId: pid, response: 'LIKE', note: '' })).status, 404)
  console.log('PASS inactive sessions blocked, idempotent owner-property conversion and revoked share links')
  const oldSettings = await ok('/api/crm/workflow-settings')
  try {
    await ok(
      `/api/crm/customer-preferences/${cid}`,
      {
        updatedAt: null,
        data: {
          roles: ['BUYER', 'OWNER'],
          channels: { whatsapp: { allowed: false, source: 'test' } },
          documents: [{ name: 'Yetki belgesi', version: '1', url: '', expiresAt: new Date(Date.now() + 86400000).toISOString() }],
        },
      },
      'PUT',
    )
    await ok('/api/crm/workflow-settings', { ...oldSettings, enabled: true }, 'PUT')
    await ok('/api/crm/workflow-settings', {})
    const count1 = (await db.query('SELECT count(*)::int n FROM "CrmTask" WHERE "customerId"=$1', [cid])).rows[0].n
    await ok('/api/crm/workflow-settings', {})
    const count2 = (await db.query('SELECT count(*)::int n FROM "CrmTask" WHERE "customerId"=$1', [cid])).rows[0].n
    assert.equal(count1, count2)
    assert.ok(count1 >= 2)
  } finally {
    await ok('/api/crm/workflow-settings', oldSettings, 'PUT')
  }
  assert.equal((await req('/api/crm/integrations/google/callback?code=fake&state=fake')).status, 400)
  console.log('PASS first-contact/document-expiry automation is idempotent; OAuth invalid state rejected')
  console.log('ALL EXTENDED CRM CHECKS PASSED')
} finally {
  await db.end()
}
