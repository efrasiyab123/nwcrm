import assert from 'node:assert/strict'
import { encode } from 'next-auth/jwt'
import pg from 'pg'
const base = 'http://localhost:3005'
const db = new pg.Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
await db.connect()
const key = `contract-api-${Date.now()}`
const actors = [key + '-owner', key + '-other', key + '-denied']
for (const id of actors) await db.query('INSERT INTO "User" (id,email,"passwordHash","firstName","lastName",role,"isActive","updatedAt") VALUES ($1,$2,\'test-login-disabled\',\'Test\',\'User\',\'User\',true,NOW())', [id, id + '@example.test'])
const perUser = Object.fromEntries(actors.slice(0, 2).map(id => [id, ['finans.sozlesmeler.goruntule', 'finans.sozlesmeler.duzenle']]))
await db.query('INSERT INTO "CrmAccessPolicy" (id,data,"updatedAt") VALUES (\'office\',$1,NOW()) ON CONFLICT (id) DO UPDATE SET data = $1', [JSON.stringify({ perUser })])
async function request(path, actor, method = 'GET', body) {
  const token = actor ? await encode({ token: { id: actor, sub: actor }, secret: 'local-contract-test-only', maxAge: 3600 }) : null
  return fetch(base + '/api/finans/contracts/sale-agreements' + path, { method, headers: { ...(token ? { Cookie: `next-auth.session-token=${token}` } : {}), 'Content-Type': 'application/json', Origin: base }, ...(body ? { body: JSON.stringify(body) } : {}) })
}
try {
  const draft = { title: key, date: '2026-09-29', kind: 'SALE', seller: { name: '', tc: '' }, buyers: [{ name: '', tc: '' }], buyerOneShare: '50', property: { description: '', value: '' }, exchange: { description: '', value: '' }, deposit: '', depositCurrency: 'TRY', depositTl: '', paymentDays: '7', transferDays: '10', transferPlace: '', copies: '3', witness: '', extraTerms: '' }
  assert.equal((await request('', null)).status, 401)
  assert.equal((await request('', actors[2], 'POST', draft)).status, 403)
  const created = await request('', actors[0], 'POST', draft)
  assert.equal(created.status, 201)
  const { id } = await created.json()
  assert.equal((await request(`/${id}?format=pdf`, actors[0])).status, 400)
  assert.equal((await request(`/${id}`, actors[1])).status, 404)
  assert.equal((await request(`/${id}`, actors[1], 'PUT', draft)).status, 404)
  assert.equal((await request(`/${id}?format=pdf`, actors[1])).status, 404)
  assert.equal((await (await request('', actors[1])).json()).length, 0)
  const complete = { ...draft, seller: { name: 'Örnek Satıcı', tc: '10000000001' }, buyers: [{ name: 'Örnek Alıcı', tc: '10000000002' }], property: { description: 'Örnek taşınmaz 123 ada 4 parsel.', value: '1000000' }, transferPlace: 'Tapu devri taraflar arasında yapılacaktır.' }
  assert.equal((await request(`/${id}`, actors[0], 'PUT', complete)).status, 200)
  const pdf = await request(`/${id}?format=pdf`, actors[0])
  assert.equal(pdf.status, 200)
  assert.equal(pdf.headers.get('content-type'), 'application/pdf')
  assert.match(pdf.headers.get('cache-control'), /no-store/)
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-')
  const catalog = {documentType:'catalog',templateId:'anahtar_teslim',title:key+' keys',date:'2026-09-29',property:'Example property',parties:[{name:'Example Sender',tc:'10000000001',address:'Example address'},{name:'Example Recipient',tc:'10000000002',address:'Example address'}],answers:{keys:'2 keys',meters:'Electricity 123',condition:'Delivered in good condition'},body:''}
  const createdCatalog = await request('',actors[0],'POST',catalog)
  assert.equal(createdCatalog.status,201)
  const catalogId = (await createdCatalog.json()).id
  assert.equal((await request(`/${catalogId}?format=pdf`,actors[0])).status,200)
  assert.equal((await request(`/${catalogId}`,actors[1])).status,404)
  assert.equal((await (await request(`/${catalogId}`,actors[0])).json()).data.templateId,'anahtar_teslim')
  const listed = await (await request('',actors[0])).json()
  assert.equal(listed.find(x=>x.id===catalogId).templateId,'anahtar_teslim')
  assert.ok(!('data' in listed[0]))
  assert.equal((await request(`/${catalogId}`,actors[0],'PUT',{...catalog,body:'Updated agreement text.'})).status,200)
  console.log('PASS: session, permissions, owner isolation, draft validation, update and PDF download')
} finally {
  await db.query('DELETE FROM "SaleAgreement" WHERE "ownerId" = ANY($1)', [actors])
  await db.query('DELETE FROM "User" WHERE id = ANY($1)', [actors])
  await db.end()
}
