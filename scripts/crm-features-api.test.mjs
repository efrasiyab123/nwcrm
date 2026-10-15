import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
// Dedicated local fixture database only (npm run test:crm:db + dev server on :3002).
// Covers bulk assignment, listing matches, showing certificates, exchange matching,
// dormant customers and shared selections. Never reads production credentials.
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
  async function req(path, body, method = body ? 'POST' : 'GET', raw = false) {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', cookie: header() }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual', signal: AbortSignal.timeout(120000) })
    if (raw) return { status: r.status, type: r.headers.get('content-type'), size: (await r.arrayBuffer()).byteLength }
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
    assert.equal((await req('/api/auth/session')).data?.user?.email, email, `login ${email}`)
  }
  return { req, login }
}
const ok = (r, label) => {
  assert.ok(r.status >= 200 && r.status < 300, `${label}: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`)
  return r.data
}

/** A small real PNG (solid square), like a captured signature. */
function png(size = 24) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    return c >>> 0
  })
  const crc = (buf) => {
    let c = 0xffffffff
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
    return (c ^ 0xffffffff) >>> 0
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const c = Buffer.alloc(4)
    c.writeUInt32BE(crc(body))
    return Buffer.concat([len, body, c])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  const rows = Buffer.concat(Array.from({ length: size }, (_, y) => Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, (y * 7) % 255)])))
  const file = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows, { level: 0 })), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${file.toString('base64')}`
}

const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
try {
  const pw = await hash('LocalDemo!2026', 10)
  const ant = `office-feat-ant-${suffix}`
  const agent = `feat-agent-${suffix}`
  const antUser = `feat-ant-${suffix}`
  await db.query(`INSERT INTO "Office" (id,name,city,"updatedAt") VALUES ($1,$2,'Antalya',NOW())`, [ant, `Antalya Özellik ${suffix}`])
  await db.query(
    `INSERT INTO "User" (id,email,"passwordHash","firstName",role,"isActive","officeId","updatedAt") VALUES ($1,$2,$3,'Konya Danışman','Danisman',true,'office-hq',NOW()),($4,$5,$3,'Antalya Broker','Broker',true,$6,NOW())`,
    [agent, `${agent}@example.test`, pw, antUser, `${antUser}@example.test`, ant],
  )
  const talep = (extra = {}) => JSON.stringify([{ id: `t-${Math.random().toString(36).slice(2)}`, durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', sehir: 'Konya', ilce: 'Selçuklu', butceMin: '3.000.000', butceMax: '4.000.000', ...extra }])
  const addCustomer = async (id, office, extra = {}) =>
    db.query(
      `INSERT INTO "Customer" (id,"adSoyad",telefon,email,"officeId",kaynak,talepler,"advisorId","createdAt","updatedAt") VALUES ($1,$2,$3,'',$4,$5,$6,$7,$8,NOW())`,
      [id, extra.name || id, `05${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`, office, extra.kaynak || null, extra.talepler ?? '[]', extra.advisorId || null, extra.createdAt || new Date()],
    )

  const hq = session()
  await hq.login('demo@nwcrm.local')
  const advisor = session()
  await advisor.login(`${agent}@example.test`)
  const branch = session()
  await branch.login(`${antUser}@example.test`)

  // 1. Bulk assignment: phone-book contacts are distributed round-robin within the office only.
  const rehber = [1, 2, 3, 4].map((i) => `rehber-${suffix}-${i}`)
  for (const id of rehber) await addCustomer(id, 'office-hq', { kaynak: 'Rehber içe aktarma' })
  await addCustomer(`rehber-ant-${suffix}`, ant, { kaynak: 'Rehber içe aktarma' })
  assert.equal((await advisor.req('/api/crm/customer-bulk')).status, 403, 'advisors cannot bulk assign')
  const bulk = ok(await hq.req('/api/crm/customer-bulk?filtre=rehber-dokunulmamis'), 'bulk list')
  assert.ok(bulk.counts['rehber-dokunulmamis'] >= 4)
  const done = ok(await hq.req('/api/crm/customer-bulk', { action: 'distribute', ids: [...rehber, `rehber-ant-${suffix}`], advisorIds: ['demo-agent', agent] }), 'distribute')
  const rows = (await db.query('SELECT id,"advisorId" FROM "Customer" WHERE id = ANY($1) ORDER BY "createdAt", id', [[...rehber, `rehber-ant-${suffix}`]])).rows
  const counts = rows.reduce((m, r) => ({ ...m, [r.advisorId]: (m[r.advisorId] || 0) + 1 }), {})
  assert.equal(counts['demo-agent'], 2)
  assert.equal(counts[agent], 2)
  assert.equal(rows.find((r) => r.id === `rehber-ant-${suffix}`).advisorId, null, 'other office untouched')
  assert.equal(done.count, 4)
  assert.equal((await branch.req('/api/crm/customer-bulk', { action: 'assign', ids: rehber, advisorIds: [antUser] })).status, 400, 'branch cannot reach HQ customers')

  // 2. Listing matches: own-office customers are named, other offices only counted.
  const buyer = `buyer-${suffix}`
  await addCustomer(buyer, 'office-hq', { name: 'Selçuklu Alıcı', talepler: talep(), advisorId: 'demo-agent' })
  await addCustomer(`buyer-ant-${suffix}`, ant, { name: 'Antalya Gizli Alıcı', talepler: talep() })
  const matches = ok(await hq.req('/api/crm/property-matches?propertyId=demo-property-1'), 'matches')
  assert.ok(matches.matches.some((m) => m.customer.id === buyer), 'headquarters sees its buyer')
  // A regular Konya advisor sees only own-office names; the Antalya buyer is just counted.
  const advisorMatches = ok(await advisor.req('/api/crm/property-matches?propertyId=demo-property-1'), 'advisor matches')
  assert.ok(!JSON.stringify(advisorMatches).includes('Antalya Gizli'))
  assert.ok(advisorMatches.otherOffices >= 1)
  const branchMatches = ok(await branch.req('/api/crm/property-matches?propertyId=demo-property-1'), 'branch matches')
  assert.ok(branchMatches.matches.some((m) => m.customer.id === `buyer-ant-${suffix}`))
  assert.ok(branchMatches.otherOffices >= 1)
  assert.ok(!JSON.stringify(branchMatches).includes('Selçuklu Alıcı'))

  // 3. Showing certificate: signed, numbered, linked to a visit and only printable by the office.
  const sig = png()
  assert.equal((await hq.req(`/api/customers/${buyer}/yer-gosterme`, { propertyIds: ['demo-property-1'], showingAt: new Date().toISOString(), customerSignature: 'data:image/png;base64,AAAA' })).status, 400)
  assert.equal((await hq.req(`/api/customers/${buyer}/yer-gosterme`, { propertyIds: ['demo-property-1'], showingAt: new Date().toISOString(), customerTc: '123' , customerSignature: sig })).status, 400)
  const cert = ok(await hq.req(`/api/customers/${buyer}/yer-gosterme`, { propertyIds: ['demo-property-1', 'demo-property-2'], showingAt: new Date().toISOString(), serviceFee: '%2 + KDV', customerSignature: sig, advisorSignature: sig }), 'certificate').certificate
  assert.match(cert.number, /^YG-\d{4}-\d{4}$/)
  const visit = (await db.query(`SELECT m.kind, count(p.*)::int n FROM "CrmMeeting" m JOIN "CrmMeetingProperty" p ON p."meetingId"=m.id JOIN "ShowingCertificate" s ON s."meetingId"=m.id WHERE s.id=$1 GROUP BY m.kind`, [cert.id])).rows[0]
  assert.deepEqual(visit, { kind: 'VISIT', n: 2 })
  const pdf = await hq.req(`/api/crm/showings/${cert.id}/pdf`, null, 'GET', true)
  assert.equal(pdf.status, 200)
  assert.match(pdf.type, /application\/pdf/)
  assert.ok(pdf.size > 2000)
  assert.equal((await branch.req(`/api/crm/showings/${cert.id}/pdf`, null, 'GET', true)).status, 404, 'other office cannot print')
  assert.equal((await branch.req(`/api/customers/${buyer}/yer-gosterme`, { propertyIds: ['demo-property-1'], showingAt: new Date().toISOString(), customerSignature: sig })).status, 403)

  // 4. Exchange matching: two customers who give what the other wants.
  const offer = async (id, customerId, district, price) =>
    db.query(`INSERT INTO "CustomerPropertyOffer" (id,"customerId","createdById",title,"propertyType",city,district,price,rooms,"updatedAt") VALUES ($1,$2,'demo-agent',$3,'Daire','Konya',$4,$5,'3+1',NOW())`, [id, customerId, `${district} 3+1`, district, price])
  const x = `takas-x-${suffix}`, y = `takas-y-${suffix}`
  await addCustomer(x, 'office-hq', { name: 'Takasçı X', talepler: talep({ ilce: 'Meram', takasTeklifId: `ox-${suffix}` }) })
  await addCustomer(y, 'office-hq', { name: 'Takasçı Y', talepler: talep({ ilce: 'Karatay', takasTeklifId: `oy-${suffix}` }) })
  await offer(`ox-${suffix}`, x, 'Karatay', 3500000)
  await offer(`oy-${suffix}`, y, 'Meram', 3600000)
  const exchange = ok(await hq.req('/api/crm/takas-eslesme'), 'exchange')
  assert.ok(exchange.mutual.some((m) => [m.a.customer.id, m.b.customer.id].sort().join() === [x, y].sort().join()))
  assert.ok(!JSON.stringify(ok(await branch.req('/api/crm/takas-eslesme'), 'branch exchange')).includes('Takasçı X'))

  // 5. Dormant customers: an active request untouched for 45 days, until a note is added.
  const sleeper = `sleeper-${suffix}`
  await addCustomer(sleeper, 'office-hq', { name: 'Uyuyan Müşteri', talepler: talep(), createdAt: new Date(Date.now() - 46 * 86400000) })
  const dormant = ok(await hq.req('/api/crm/uyuyan-musteriler?gun=30'), 'dormant')
  assert.ok(dormant.items.some((i) => i.id === sleeper && i.days >= 45))
  assert.ok(!dormant.items.some((i) => i.id === buyer), 'recent activity is not dormant')
  ok(await hq.req(`/api/customers/${sleeper}/notlar`, { text: 'Aradım' }), 'note')
  assert.ok(!ok(await hq.req('/api/crm/uyuyan-musteriler?gun=30'), 'dormant after').items.some((i) => i.id === sleeper))

  // 6. Selection: suggested listings, then a public link the customer can open.
  const suggestions = ok(await hq.req(`/api/customers/${buyer}/uygun-ilanlar`), 'suggestions')
  assert.ok(suggestions.items.some((i) => i.id === 'demo-property-1'))
  // Advisors share only for their own customers (existing rule); the buyer's advisor is demo-agent.
  assert.equal((await advisor.req('/api/crm/workspace', { action: 'SHARE', customerId: buyer, propertyIds: ['demo-property-1'] })).status, 403)
  const share = ok(await hq.req('/api/crm/workspace', { action: 'SHARE', customerId: buyer, propertyIds: ['demo-property-1'] }), 'share')
  assert.match(share.url, /^\/public\/secim\//)
  const publicPage = await fetch(base + share.url, { redirect: 'manual' })
  assert.equal(publicPage.status, 200)
  assert.equal((await branch.req('/api/crm/workspace', { action: 'SHARE', customerId: buyer, propertyIds: ['demo-property-1'] })).status, 403, 'other office cannot share')
  console.log('CRM features API: all checks passed')
} finally {
  await db.end()
}
