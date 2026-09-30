// Run with the isolated fixture DB and dev server only; never production.
// CRM_AI_URL=http://127.0.0.1:11436 NEXTAUTH_URL=http://localhost:3003
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
const base = 'http://localhost:3003'
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55432/postgres' })
let cookies = {}, mode = 'search', calls = 0
const testPhone = '05' + Date.now().toString().slice(-9)
const fake = createServer(async (req, res) => {
  let text = ''; for await (const chunk of req) text += chunk
  const payload = JSON.parse(text); calls++
  assert.ok(payload.format.anyOf?.length > 0)
  assert.ok(payload.messages.every(m => ['system', 'user', 'assistant'].includes(m.role)))
  const intent = { action: 'search_customers', query: 'Hocacihan daire isteyen', title: '', date: '', time: '', customerQuery: '', kind: 'meeting', question: '' }
  if (mode === 'plan' || mode === 'other-customer') Object.assign(intent, { action: 'plan_task', title: 'Ekip toplantısı', date: new Date(Date.now()+86400000).toISOString().slice(0,10), time: '17:00', customerQuery: mode === 'other-customer' ? 'Gizli Müşteri' : '' })
  if (mode === 'clarify') Object.assign(intent, { action: 'clarify', question: 'Hangi gün ve sabah mı akşam mı?' })
  if (mode === 'list') intent.action = 'list_tasks'
  if (mode === 'chat') Object.assign(intent,{action:'chat',question:'Bugün nasıl gidiyor?'})
  if (mode === 'create') Object.assign(intent,{action:'create_customer',name:'Asistan Yeni Test',phone:testPhone})
  if (mode === 'note') Object.assign(intent,{action:'update_customer',customerQuery:'Açık Müşteri',note:'Akşam aranacak'})
  if (mode === 'tapu') Object.assign(intent,{action:'read_tapu',query:''})
  if (mode === 'property') Object.assign(intent,{action:'create_property',title:'Test Antalya',city:'Antalya',category:'Daire',transaction:'Sale',price:'3000000',currency:'TRY'})
  if (mode === 'request') Object.assign(intent,{action:'add_request',customerQuery:'Açık Müşteri',city:'Antalya',category:'Daire',transaction:'Sale'})
  if (mode === 'details-hidden') Object.assign(intent,{action:'customer_details',customerQuery:'Gizli Müşteri'})
  res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ message: { content: JSON.stringify(intent) } }))
})
await new Promise(resolve => fake.listen(11436, '127.0.0.1', resolve))
await db.connect()
async function request(body, anonymous = false, origin) {
  const r = await fetch(base+'/api/crm/assistant', { method: 'POST', headers: { 'content-type': 'application/json', ...(anonymous ? {} : { cookie: Object.entries(cookies).map(([k,v]) => `${k}=${v}`).join('; ') }), ...(origin ? { origin } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) })
  return { status: r.status, data: await r.json() }
}
function acceptCookies(r) { for (const c of r.headers.getSetCookie()) { const [pair] = c.split(';'), i = pair.indexOf('='); cookies[pair.slice(0,i)] = pair.slice(i+1) } }
async function login(email) {
  cookies = {}; const csrf = await fetch(base+'/api/auth/csrf'); acceptCookies(csrf)
  const r = await fetch(base+'/api/auth/callback/credentials', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join('; ') }, body: new URLSearchParams({ csrfToken: (await csrf.json()).csrfToken, email, password: 'LocalDemo!2026', json:'true' }) }); acceptCookies(r)
}
const id = `assistant-${Date.now()}`, other = `${id}-other`, email = `${id}@example.test`
try {
  await db.query('INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") VALUES ($1,$2,$3,\'User\',true,NOW()),($4,$5,$3,\'User\',true,NOW())',[id,email,await hash('LocalDemo!2026',10),other,other+'@example.test'])
  for (const [cid, name, advisor] of [[id+'-c','Açık Müşteri',id],[other+'-c','Gizli Müşteri',other]]) await db.query('INSERT INTO "Customer" (id,"adSoyad",telefon,email,"advisorId",talepler,"updatedAt") VALUES ($1,$2,\'05000000000\',\'test@example.test\',$3,$4,NOW())',[cid,name,advisor,JSON.stringify([{mahalle:'Hocacihan',kategori:'Konut'}])])
  assert.equal((await request({message:'ara'},true)).status,401)
  await login(email)
  assert.equal((await request({message:'ara'},false,'https://untrusted.example')).status,403)
  const found = await request({message:'Hocacihan daire isteyen'})
  assert.equal(found.status,200); assert.equal(found.data.links.length,1); assert.equal(found.data.links[0].label,'Açık Müşteri')
  mode='other-customer'; const guestPlan = (await request({message:'Gizli Müşteri ile yarın 17:00'})).data.draft; assert.equal(guestPlan.participantName, 'Gizli Müşteri'); assert.equal(JSON.parse(Buffer.from(guestPlan.token.split('.')[0], 'base64url').toString()).customerId, undefined)
  mode='clarify'; const before=(await db.query('SELECT count(*) FROM "CrmTask"')).rows[0].count
  assert.match((await request({message:'5te toplantı'})).data.message,/Hangi gün/)
  assert.equal((await db.query('SELECT count(*) FROM "CrmTask"')).rows[0].count,before)
  mode='plan'; const plan = await request({message:'Yarın 17:00 ekip toplantısı'})
  assert.equal(plan.status,200); assert.ok(plan.data.draft.token)
  assert.equal((await db.query('SELECT count(*) FROM "CrmTask"')).rows[0].count,before)
  assert.equal((await request({confirmToken:plan.data.draft.token+'x'})).status,400)
  const saved = await Promise.all([request({confirmToken:plan.data.draft.token}),request({confirmToken:plan.data.draft.token})])
  assert.ok(saved.every(r=>r.status===200)); assert.equal(saved[0].data.links[0].href,saved[1].data.links[0].href)
  assert.equal(Number((await db.query('SELECT count(*) FROM "CrmTask"')).rows[0].count),Number(before)+1)
  mode='list'; assert.equal((await request({message:'işlerim'})).data.links.length,1)
  await login(other+'@example.test'); assert.equal((await request({confirmToken:plan.data.draft.token})).status,400)
  assert.equal((await request({message:'işlerim'})).data.links.length,0)
  await login(email)
  await db.query('INSERT INTO "CrmAccessPolicy" (id,data,"updatedAt") VALUES (\'office\',$1,NOW()) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data',[JSON.stringify({perUser:{[id]:['crm.musteri.goruntule']}})])
  assert.equal((await request({confirmToken:plan.data.draft.token})).status,403)
  mode='create';assert.equal((await request({message:`Asistan Yeni Test, ${testPhone} müşterisini kaydet`})).status,403)
  mode='tapu';assert.equal((await request({message:'Tapu kayıtları ne durumda?'})).status,403)
  await db.query('UPDATE "CrmAccessPolicy" SET data=$1 WHERE id=\'office\'',[JSON.stringify({perUser:{[id]:['crm.*','ilan.*','yonetim.*']}})])
  mode='chat';assert.match((await request({message:'Bugün biraz yorgunum'})).data.message,/nasıl/)
  mode='create';const created=await request({message:`Asistan Yeni Test, ${testPhone} müşterisini kaydet`});assert.equal(created.status,200);assert.match(created.data.message,/kaydedildi/)
  assert.equal((await request({message:`Asistan Yeni Test, ${testPhone} müşterisini kaydet`})).status,409)
  mode='details-hidden';assert.equal((await request({message:'Gizli Müşteri hakkında bilgi'})).status,400)
  mode='note';const nd=await request({message:'Açık Müşteri not ekle Akşam aranacak'});assert.ok(nd.data.draft)
  assert.equal((await request({confirmToken:nd.data.draft.token+'x'})).status,400)
  const twice=await Promise.all([request({confirmToken:nd.data.draft.token}),request({confirmToken:nd.data.draft.token})]);assert.ok(twice.every(x=>x.status===200))
  assert.equal((await db.query('SELECT "ozelNot" FROM "Customer" WHERE id=$1',[id+'-c'])).rows[0].ozelNot,'Akşam aranacak')
  const stale=await request({message:'Açık Müşteri not ekle Akşam aranacak'});await db.query('UPDATE "Customer" SET "updatedAt"=NOW() WHERE id=$1',[id+'-c']);assert.equal((await request({confirmToken:stale.data.draft.token})).status,400)
  mode='request';const rd=await request({message:'Açık Müşteri Antalya satılık daire talebi ekle'});assert.ok(rd.data.draft);assert.equal((await request({confirmToken:rd.data.draft.token})).status,200)
  const wanted=await request({message:'Antalyada satılık ev arıyan müşterileri bul'});assert.equal(wanted.data.links.length,1);assert.equal(wanted.data.links[0].label,'Açık Müşteri')
  mode='property';const pd=await request({message:'Antalya satılık daire 3000000 TRY ilan ekle'});assert.ok(pd.data.draft)
  const pp=await Promise.all([request({confirmToken:pd.data.draft.token}),request({confirmToken:pd.data.draft.token})]);assert.ok(pp.every(x=>x.status===200));assert.equal(pp[0].data.links[0].href,pp[1].data.links[0].href)
  const propertyId=pp[0].data.links[0].href.split('/').at(-1)
  await db.query('UPDATE "CrmAccessPolicy" SET data=$1 WHERE id=\'office\'',[JSON.stringify({perUser:{[id]:['crm.*','ilan.*','yonetim.*','tapu.*']}})])
  for (const [tid,pid,note] of [[id+'-t',propertyId,'Kimlik evrakı bekleniyor'],[other+'-t','demo-property-1','Gizli tapu notu']]) await db.query('INSERT INTO "TapuTransaction" (id,"propertyId","transactionType",status,"islemTarihi",notes,"updatedAt") VALUES ($1,$2,\'SATIS\',\'DOCS_PENDING\',NOW(),$3,NOW())',[tid,pid,note])
  mode='tapu';const deed=await request({message:'Tapu kayıtları ne durumda?'});assert.equal(deed.status,200);assert.match(deed.data.message,/Kimlik evrakı/);assert.doesNotMatch(deed.data.message,/Gizli tapu/)

  assert.equal((await db.query('SELECT "publishOnWebsite" FROM "Property" WHERE id=$1',[propertyId])).rows[0].publishOnWebsite,false)
  assert.equal((await request({message:'Satılık ilanları göster'})).data.links.length,1)
  await login(other+'@example.test');assert.equal((await request({confirmToken:pd.data.draft.token})).status,400);assert.equal((await request({message:'Satılık ilanları göster'})).data.links,undefined)
  await login(email)
  await db.query('UPDATE "User" SET "isActive"=false WHERE id=$1',[id])
  assert.equal((await request({message:'ara'})).status,401)
  console.log(`PASS assistant HTTP: authentication, CSRF, customer isolation, clarification without writes, signed drafts, parallel idempotency, actor binding, task isolation revoked permissions, customer creation, note/request updates, property creation, mutation replay/staleness and scoped deed reads (${calls} model calls).`)
} finally { await db.end(); await new Promise(resolve=>fake.close(resolve)) }
