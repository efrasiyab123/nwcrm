import assert from 'node:assert/strict'
import { Client } from 'pg'
const base = 'http://localhost:3002'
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
    data = raw.slice(0, 150)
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
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
const pid = `test-flow-${suffix}`
await db.query(
  "INSERT INTO \"Property\" (id,title,type,\"propertyType\",status,currency,\"uploadedById\",\"portfolioAdvisorId\",\"updatedAt\") VALUES ($1,$2,'Satilik','Daire','Active','TRY','demo-agent','demo-agent',NOW())",
  [pid, 'Akış testi mülkü'],
)
let deal = await ok('/api/crm/workspace', {
  action: 'CREATE',
  customerId: 'demo-customer',
  propertyId: pid,
  advisorId: 'demo-agent',
  nextAction: 'Gösterim planla',
})
assert.equal((await req('/api/crm/workspace', { action: 'CREATE', customerId: 'demo-customer', propertyId: pid })).status, 400)
deal = await ok('/api/crm/workspace', { action: 'OFFER', id: deal.id, updatedAt: deal.updatedAt, side: 'BUYER', amount: '4500000', note: 'Peşin' })
assert.equal((await req('/api/crm/workspace', { action: 'UPDATE', id: deal.id, updatedAt: 'stale', stage: 'VIEWING' })).status, 400)
assert.equal(
  (
    await req('/api/crm/workspace', {
      action: 'CLOSE',
      id: deal.id,
      updatedAt: deal.updatedAt,
      closedById: 'demo-agent',
      agreedPrice: '4500000',
      commissionTotal: '100000',
      advisorShare: '110000',
    })
  ).status,
  400,
)
deal = await ok('/api/crm/workspace', {
  action: 'CLOSE',
  id: deal.id,
  updatedAt: deal.updatedAt,
  closedById: 'demo-agent',
  agreedPrice: '4500000',
  commissionTotal: '100000',
  advisorShare: '40000',
})
assert.equal(Number(deal.companyShare), 60000)
deal = await ok('/api/crm/workspace', { action: 'PAYMENT', id: deal.id, updatedAt: deal.updatedAt, amount: '10000', reference: `test-${suffix}` })
assert.equal(Number(deal.paidToAdvisor), 10000)
assert.equal(
  (await req('/api/crm/workspace', { action: 'PAYMENT', id: deal.id, updatedAt: deal.updatedAt, amount: '40000', reference: `test-over-${suffix}` }))
    .status,
  400,
)
console.log('PASS create, duplicate opportunity, offer, stale edit, commission split, partial payment and overpayment')
const prev = await ok('/api/customers/demo-customer')
await ok('/api/customers/demo-customer', { ozelNot: prev.ozelNot || 'Test notu' }, 'PATCH')
const after = await ok('/api/customers/demo-customer')
assert.equal(after.telefon, prev.telefon)
assert.equal(after.adSoyad, prev.adSoyad)
console.log('PASS partial customer update preserves omitted fields')
const task = await ok('/api/crm/workspace', {
  action: 'FOLLOW_UP',
  customerId: 'demo-customer',
  propertyId: pid,
  title: 'Test bağlantılı takip',
  dueDate: new Date(Date.now() + 86400000).toISOString(),
})
assert.equal(task.customerId, 'demo-customer')
assert.equal((await db.query('SELECT count(*)::int AS n FROM "CrmTask" WHERE id=$1', [task.id])).rows[0].n, 1)
console.log('PASS linked task persists in database')
const share = await ok('/api/crm/workspace', { action: 'SHARE', customerId: 'demo-customer', propertyIds: ['demo-property-1'] })
const token = share.url.split('/').pop()
const publicData = await req('/api/public/selection/' + token, null, 'GET', true)
assert.equal(publicData.status, 200)
assert.equal(publicData.data.properties[0].agentComment, undefined)
assert.equal(publicData.data.properties[0].ownerPhone, undefined)
assert.equal(
  (await req('/api/public/selection/' + token, { propertyId: 'demo-property-1', response: 'LIKE', note: 'Beğendim' }, 'POST', true)).status,
  200,
)
console.log('PASS scoped public selection and private-field exclusion')
await db.end()
console.log('ALL WORKFLOW CHECKS PASSED')
