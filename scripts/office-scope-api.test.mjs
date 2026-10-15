import assert from 'node:assert/strict'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
// Dedicated local fixture database only (npm run test:crm:db + dev server on :3002).
// Never reads DATABASE_URL or production credentials.
const base = 'http://localhost:3002',
  suffix = Date.now()

function session() {
  const cookies = {}
  const header = () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ')
  const keep = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [pair] = c.split(';')
      const i = pair.indexOf('=')
      cookies[pair.slice(0, i)] = pair.slice(i + 1)
    }
  }
  async function req(path, body, method = body ? 'POST' : 'GET') {
    const r = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', cookie: header() },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(120000),
    })
    const text = await r.text()
    let data
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
    return { status: r.status, data }
  }
  async function login(email) {
    const csrf = await fetch(base + '/api/auth/csrf')
    keep(csrf)
    const token = (await csrf.json()).csrfToken
    const r = await fetch(base + '/api/auth/callback/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: header() },
      body: new URLSearchParams({ csrfToken: token, email, password: 'LocalDemo!2026', json: 'true' }),
    })
    keep(r)
    const s = await req('/api/auth/session')
    assert.equal(s.data?.user?.email, email, `login ${email}`)
  }
  return { req, login }
}
const ok = (r, label) => {
  assert.ok(r.status >= 200 && r.status < 300, `${label}: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`)
  return r.data
}

const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
try {
  const ant = `office-ant-${suffix}`
  const pw = await hash('LocalDemo!2026', 10)
  const brokerEmail = `ant-broker-${suffix}@example.test`
  const agentEmail = `ant-agent-${suffix}@example.test`
  const brokerId = `ant-broker-${suffix}`
  const agentId = `ant-agent-${suffix}`
  const antCustomer = `ant-cust-${suffix}`
  const hqCustomer = `hq-cust-${suffix}`
  const talep = (sehir, id) => JSON.stringify([{ id, durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', sehir, ilce: 'Merkez', butceMin: '2.000.000', butceMax: '3.000.000', aciklama: 'gizli not 0555' }])
  await db.query(`INSERT INTO "Office" (id,name,city,"updatedAt") VALUES ($1,$2,'Antalya',NOW())`, [ant, `Antalya Test ${suffix}`])
  await db.query(`INSERT INTO "User" (id,email,"passwordHash","firstName",role,"isActive","officeId","updatedAt") VALUES ($1,$2,$3,'Ant Broker','Broker',true,$4,NOW()),($5,$6,$3,'Ant Danışman','Danisman',true,$4,NOW())`, [brokerId, brokerEmail, pw, ant, agentId, agentEmail])
  await db.query(`INSERT INTO "Customer" (id,"adSoyad",telefon,email,"officeId","advisorId",talepler,"updatedAt") VALUES ($1,'Antalya Müşterisi',$2,'',$3,$4,$5,NOW())`, [antCustomer, `0532${String(suffix).slice(-7)}`, ant, agentId, talep('Antalya', 't-ant')])
  const hqPhone = `0533${String(suffix).slice(-7)}`
  await db.query(`INSERT INTO "Customer" (id,"adSoyad",telefon,email,"officeId","advisorId",talepler,"updatedAt") VALUES ($1,'Konya Gizli Müşteri',$2,'',  'office-hq','demo-agent',$3,NOW())`, [hqCustomer, hqPhone, talep('Konya', 't-hq')])
  await db.query(`UPDATE "Property" SET "ownerName"='Malik Bey', "ownerPhone"='05009998877', "officeId"='office-hq' WHERE id='demo-property-1'`)

  const broker = session()
  await broker.login(brokerEmail)
  const hq = session()
  await hq.login('demo@nwcrm.local')

  // Customers are office-private.
  const list = ok(await broker.req('/api/customers'), 'list')
  assert.ok(list.some((c) => c.id === antCustomer))
  assert.ok(!list.some((c) => c.id === hqCustomer || c.id === 'demo-customer'))
  assert.equal((await broker.req(`/api/customers/${hqCustomer}`)).status, 403)
  assert.equal((await broker.req(`/customers/details?id=${hqCustomer}`)).status, 403)
  assert.equal((await broker.req(`/api/customers/${hqCustomer}/notlar`, { text: 'x' })).status, 403)
  assert.equal((await broker.req('/api/crm/property-offers', { customerId: hqCustomer, title: 'x' })).status, 403)
  const search = ok(await broker.req('/api/crm/search?q=Gizli'), 'search')
  assert.ok(!JSON.stringify(search).includes(hqCustomer))
  // Headquarters administrators see every office.
  assert.ok(ok(await hq.req('/api/customers'), 'hq list').some((c) => c.id === antCustomer))

  // Listings are shared, but private owner data and changes stay with the owning office.
  const listing = ok(await broker.req('/api/properties/demo-property-1'), 'listing')
  assert.equal(listing.ownerPhone, null)
  assert.equal(listing.ownerName, null)
  assert.equal(listing.foreignOffice, true)
  assert.equal(ok(await hq.req('/api/properties/demo-property-1'), 'hq listing').ownerPhone, '05009998877')
  assert.equal((await broker.req('/api/properties/demo-property-1', { title: 'değişti' }, 'PUT')).status, 403)

  // Staff management is limited to the manager's own office.
  const staff = ok(await broker.req('/api/users'), 'users')
  assert.ok(staff.every((u) => u.officeId === ant), JSON.stringify(staff.map((u) => u.officeId)))
  assert.equal((await broker.req('/api/users/demo-agent', { isActive: false }, 'PATCH')).status, 403)
  assert.equal((await broker.req(`/api/users/${agentId}`, { officeId: 'office-hq' }, 'PATCH')).status, 403)
  const created = ok(await broker.req('/api/users', { email: `ant-new-${suffix}@example.test`, firstName: 'Yeni', role: 'Danisman', password: 'Antalya2026', officeId: 'office-hq' }), 'create staff')
  assert.equal(created.user.officeId, ant, 'office managers always add to their own office')

  // Permissions: own staff only, within own rights; role templates stay with headquarters.
  const policy = ok(await broker.req('/api/access-policy'), 'policy')
  assert.equal(policy.canEditRoles, false)
  assert.ok(!Object.keys(policy.data.perUser).includes('demo-agent'))
  const saved = ok(
    await broker.req('/api/access-policy', { updatedAt: policy.updatedAt, data: { roleTemplates: { Danisman: ['*'] }, perUser: { [agentId]: ['crm.*'], 'demo-agent': [] } } }, 'PUT'),
    'policy put',
  )
  const stored = saved.data
  assert.deepEqual(stored.perUser[agentId], ['crm.*'])
  assert.notDeepEqual(stored.roleTemplates.Danisman, ['*'])

  // Modules not yet separated per office are closed to branch offices.
  assert.equal((await broker.req('/api/finans/accounts')).status, 403)
  assert.equal((await broker.req('/panel/finans/kasa')).status, 403)
  assert.equal((await broker.req('/api/offices', { name: 'Korsan' })).status, 403)

  // Duplicate phone in another office: refused without revealing the customer.
  const dup = await broker.req('/api/customers', { adSoyad: 'Deneme', telefon: hqPhone })
  assert.equal(dup.status, 409)
  assert.match(dup.data.error, /başka bir ofiste/)
  assert.ok(!JSON.stringify(dup.data).includes('Konya Gizli'))

  // Network needs are anonymous; sharing needs the owning office's approval.
  const demands = ok(await broker.req('/api/crm/network-demands?sehir=konya'), 'demands')
  const need = demands.items.find((d) => d.ref === hqCustomer)
  assert.ok(need, 'HQ need visible to the network')
  const raw = JSON.stringify(demands)
  assert.ok(!raw.includes('Konya Gizli') && !raw.includes(hqPhone) && !raw.includes('gizli not'), 'no identity or free text')
  assert.equal((await broker.req('/api/crm/network-demands', { ref: hqCustomer, talepId: 't-hq', note: '' })).status, 400)
  ok(await broker.req('/api/crm/network-demands', { ref: hqCustomer, talepId: 't-hq', note: 'Uygun ilanımız var' }), 'ask share')
  const outgoing = ok(await broker.req('/api/crm/office-shares'), 'outgoing').outgoing.find((s) => s.office === 'Konya Merkez' && s.status === 'PENDING')
  assert.equal(outgoing.customerId, null, 'identity hidden until approval')
  const incoming = ok(await hq.req('/api/crm/office-shares'), 'incoming').incoming.find((s) => s.customer.id === hqCustomer)
  assert.equal((await broker.req(`/api/crm/office-shares/${incoming.id}`, { decision: 'APPROVED' }, 'PATCH')).status, 403, 'requester cannot approve itself')
  ok(await hq.req(`/api/crm/office-shares/${incoming.id}`, { decision: 'APPROVED' }, 'PATCH'), 'approve')
  assert.equal((await broker.req(`/api/customers/${hqCustomer}`)).status, 200, 'shared customer now visible')
  ok(await hq.req(`/api/crm/office-shares/${incoming.id}`, { decision: 'REJECTED' }, 'PATCH'), 'revoke')
  assert.equal((await broker.req(`/api/customers/${hqCustomer}`)).status, 403, 'revoked share hides the customer again')

  // Headquarters opens an office with a new manager.
  const office = ok(
    await hq.req('/api/offices', { name: `Ankara Test ${suffix}`, city: 'Ankara', manager: { firstName: 'Ankara', email: `ank-${suffix}@example.test`, password: 'Ankara2026' } }),
    'open office',
  )
  const manager = (await db.query('SELECT role, "officeId" FROM "User" WHERE email=$1', [`ank-${suffix}@example.test`])).rows[0]
  assert.equal(manager.officeId, office.office.id)
  assert.equal(manager.role, 'Broker')
  console.log('Office scope API: all checks passed')
} finally {
  await db.end()
}
