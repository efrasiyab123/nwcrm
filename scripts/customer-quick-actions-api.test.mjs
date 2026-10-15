import assert from 'node:assert/strict'
import { Client } from 'pg'
// Dedicated local fixture database only (npm run test:crm:db + dev server on :3002).
// Never reads DATABASE_URL or production credentials.
const base = 'http://localhost:3002',
  suffix = Date.now()
let cookies = {}
const cookieHeader = () =>
  Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ')
function keepCookies(response) {
  for (const c of response.headers.getSetCookie()) {
    const [pair] = c.split(';')
    const i = pair.indexOf('=')
    cookies[pair.slice(0, i)] = pair.slice(i + 1)
  }
}
async function req(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', cookie: cookieHeader() },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(120000),
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return { status: response.status, data }
}
async function ok(path, body, method) {
  const r = await req(path, body, method)
  assert.ok(r.status >= 200 && r.status < 300, `${path}: ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`)
  return r.data
}
async function login(email) {
  cookies = {}
  const csrf = await fetch(base + '/api/auth/csrf')
  keepCookies(csrf)
  const token = (await csrf.json()).csrfToken
  const r = await fetch(base + '/api/auth/callback/credentials', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', cookie: cookieHeader() },
    body: new URLSearchParams({ csrfToken: token, email, password: 'LocalDemo!2026', json: 'true' }),
  })
  keepCookies(r)
  assert.equal((await ok('/api/auth/session')).user.email, email)
}
const talep = (extra = {}) => ({ islemTipi: 'Satılık', kategori: 'Konut', sehir: 'Konya', ilce: 'Selçuklu', butceMin: '3.000.000', butceMax: '4.000.000', odaMin: '3', ...extra })
const offer = { title: 'Takas testi 2+1', transactionType: 'SALE', propertyType: 'Daire', city: 'Konya', district: 'Karatay', price: '2500000', currency: 'TRY', status: 'NEW', photos: [] }

const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
try {
  // Unauthenticated writes are refused before reaching the handlers.
  assert.equal((await req('/api/customers/demo-customer/talepler', { talep: talep() })).status, 401)

  await login('demo@nwcrm.local')
  const phone = `05${String(suffix).slice(-9)}`
  const { customer } = await ok('/api/customers', { tip: 'Kisi', durum: 'Aktif', adSoyad: 'Hızlı Akış Testi', telefon: phone, talepler: [], timeline: [] })
  const id = customer.id
  const path = `/api/customers/${id}/talepler`

  // A plain request; a client-supplied link is ignored.
  const first = await ok(path, { talep: talep({ takasTeklifId: 'someone-elses-offer', bilinmeyenAlan: 'x' }) })
  assert.equal(first.talep.takasTeklifId, undefined)
  assert.equal(first.talep.bilinmeyenAlan, undefined)
  assert.equal(first.talep.islemTipi, 'Satılık')

  // Exchange: the offered property and the request are saved together and linked.
  const takas = await ok(path, { talep: talep({ ilce: 'Meram' }), takasTeklif: offer })
  assert.ok(takas.offerId)
  assert.equal(takas.talep.takasTeklifId, takas.offerId)
  const offerRow = (await db.query('SELECT "customerId", title FROM "CustomerPropertyOffer" WHERE id=$1', [takas.offerId])).rows[0]
  assert.equal(offerRow.customerId, id)
  const roles = (await db.query('SELECT roles FROM "Customer" WHERE id=$1', [id])).rows[0].roles
  assert.ok(roles.includes('BUYER') && roles.includes('OWNER'), JSON.stringify(roles))

  // Linking an offer that belongs to another customer is refused.
  const foreign = await db.query(
    `INSERT INTO "CustomerPropertyOffer" (id,"customerId","createdById",title,"propertyType",city,"updatedAt") VALUES ($1,'demo-customer','demo-agent','Başkasının mülkü','Daire','Konya',NOW()) RETURNING id`,
    [`foreign-${suffix}`],
  )
  const refused = await req(path, { talep: talep(), takasTeklifId: foreign.rows[0].id })
  assert.equal(refused.status, 400)

  // Validation messages reach the user.
  const invalid = await req(path, { talep: talep({ sehir: '', islemTipi: 'Takas' }) })
  assert.equal(invalid.status, 400)
  assert.match(invalid.data.error, /İşlem tipini/)

  // Editing one request keeps its exchange link and leaves the others untouched.
  const edited = await ok(path, { talep: { ...takas.talep, butceMax: '5.000.000', takasTeklifId: 'tampered' } }, 'PUT')
  assert.equal(edited.talep.takasTeklifId, takas.offerId)
  const stored = (await db.query('SELECT talepler FROM "Customer" WHERE id=$1', [id])).rows[0].talepler
  assert.equal(stored.length, 2)
  assert.equal(stored[0].butceMax, '4.000.000')
  assert.equal(stored[1].butceMax, '5.000.000')

  // At most five requests per customer.
  await ok(path, { talep: talep() })
  await ok(path, { talep: talep() })
  await ok(path, { talep: talep() })
  const sixth = await req(path, { talep: talep() })
  assert.equal(sixth.status, 400)
  assert.match(sixth.data.error, /en fazla 5/)

  // Concurrent notes are all kept (row lock on the customer).
  assert.equal((await req(`/api/customers/${id}/notlar`, { text: '   ' })).status, 400)
  await Promise.all(['Aradım', 'Mülk gösterildi', 'Teklif iletildi'].map((text) => ok(`/api/customers/${id}/notlar`, { text, date: '2026-10-15' })))
  const timeline = (await db.query('SELECT timeline FROM "Customer" WHERE id=$1', [id])).rows[0].timeline
  assert.equal(timeline.length, 3)
  assert.ok(timeline.every((e) => / — \S/.test(e.text)), 'note keeps its author')

  // A reminder is a task assigned to the current user and linked to the customer.
  assert.equal((await req(`/api/customers/${id}/hatirlatma`, { title: 'Tekrar ara', dueDate: '2026-10-20' })).status, 400)
  const due = new Date(Date.now() + 86400000).toISOString()
  const { task } = await ok(`/api/customers/${id}/hatirlatma`, { title: 'Tekrar ara', dueDate: due, taskType: 'Musteri Aramasi' })
  assert.equal(task.customerId, id)
  assert.deepEqual(task.assigneeUserIds, ['demo-agent'])
  assert.equal((await db.query('SELECT "customerId" FROM "CrmTask" WHERE id=$1', [task.id])).rows[0].customerId, id)

  // Pages respond; the admin layout renders on the client, so content is checked in the browser.
  assert.equal((await req(`/customers/details?id=${id}`)).status, 200)
  assert.equal((await req(`/customers/details?id=${id}&ac=takas`)).status, 200)
  assert.equal((await req('/customers/add')).status, 200)
  assert.equal((await req('/customers/add?tam=1')).status, 200)
  console.log('Customer quick actions API: all checks passed')
} finally {
  await db.end()
}
