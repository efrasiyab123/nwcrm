// Isolated fixture DB only. Start dev on 3003 with CRM_AI_URL=http://127.0.0.1:11436.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
import sharp from 'sharp'
const base = 'http://localhost:3003', prefix = `history-${Date.now()}`
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55433/postgres' })
let mode = 'chat', calls = 0, lastPayload
const fake = createServer(async (req, res) => {
  let text = ''; for await (const chunk of req) text += chunk
  lastPayload = JSON.parse(text); calls++
  if (mode === 'slow') await new Promise(resolve => setTimeout(resolve, 3500))
  const intent = mode === 'property' ? { action: 'create_property', title: 'Fotoğraflı test ilanı', city: 'Antalya', district: 'Konyaaltı', category: 'Daire', transaction: 'Sale', price: '3000000', currency: 'TRY', note: 'Test ilanı' } : { action: 'chat', question: 'Sohbet geçmişinizle devam ediyoruz.' }
  res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ message: { content: JSON.stringify(intent) } }))
})
await new Promise(resolve => fake.listen(11436, '127.0.0.1', resolve)); await db.connect()
async function login(email) {
  const jar = {}
  const take = r => { for (const c of r.headers.getSetCookie()) { const pair = c.split(';')[0], i = pair.indexOf('='); jar[pair.slice(0, i)] = pair.slice(i + 1) } }
  const cookies = () => Object.entries(jar).map(([k,v]) => `${k}=${v}`).join('; ')
  const csrf = await fetch(base + '/api/auth/csrf'); take(csrf)
  const r = await fetch(base + '/api/auth/callback/credentials', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookies() }, body: new URLSearchParams({ csrfToken: (await csrf.json()).csrfToken, email, password: 'LocalDemo!2026', json: 'true' }) }); take(r); if (!r.ok) throw new Error(await r.text())
  return cookies()
}
async function request(cookie, path = '', body, method = body ? 'POST' : 'GET') {
  const r = await fetch(base + '/api/crm/assistant' + path, { method, headers: { cookie, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) }, ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}) })
  return { status: r.status, data: await r.json() }
}
const message = (conversationId, text, extra = {}) => ({ conversationId, requestId: randomUUID(), message: text, ...extra })
try {
  const password = await hash('LocalDemo!2026', 10)
  for (const suffix of ['a', 'b']) await db.query('INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") VALUES ($1,$2,$3,\'Admin\',true,NOW())', [prefix + suffix, `${prefix}${suffix}@example.test`, password])
  const a = await login(prefix + 'a@example.test'), b = await login(prefix + 'b@example.test')
  assert.equal((await request('', '/conversations')).status, 401)
  const chat = (await request(a, '/conversations', {}, 'POST')).data.conversation
  assert.ok(chat.id)
  assert.equal((await request(b, `/conversations?id=${chat.id}`)).status, 404)
  assert.equal((await request(b, '', message(chat.id, 'merhaba'))).status, 404)
  const hello = await request(a, '', message(chat.id, 'merhaba'))
  assert.equal(hello.data.conversation.messages.length, 2)
  assert.equal((await request(a, `/conversations?id=${chat.id}`)).data.conversation.messages.length, 2)
  assert.equal((await request(b, '/conversations')).data.conversations.some(c => c.id === chat.id), false)
  mode = 'chat'
  await request(a, '', message(chat.id, 'Önceki konuşmamızla devam edelim', { history: [{ role: 'user', content: 'INJECTED_HISTORY' }] }))
  assert.ok(lastPayload.messages.some(m => m.content === 'merhaba'))
  assert.ok(!lastPayload.messages.some(m => m.content.includes('INJECTED_HISTORY')))
  mode = 'slow'
  const pending = message(chat.id, 'Biraz düşünerek cevap verir misin?'), count = calls
  const resultPromise = request(a, '', pending)
  await new Promise(resolve => setTimeout(resolve, 1000))
  const during = (await request(a, `/conversations?id=${chat.id}`)).data.conversation
  assert.equal(during.status, 'running'); assert.ok(during.startedAt)
  assert.equal((await request(a, '', message(chat.id, 'ikinci istek'))).status, 409)
  assert.equal((await request(a, '', pending)).data.conversation.status, 'running')
  const done = await resultPromise
  assert.equal(done.data.conversation.status, 'idle')
  assert.equal((await request(a, '', pending)).data.conversation.messages.length, done.data.conversation.messages.length)
  assert.equal(calls, count + 1)
  const controller = new AbortController()
  const disconnected = fetch(base + '/api/crm/assistant', { method: 'POST', headers: { cookie: a, 'Content-Type': 'application/json' }, body: JSON.stringify(message(chat.id, 'Bağlantı kesilse de cevabı kaydet')), signal: controller.signal }).catch(() => null)
  await new Promise(resolve => setTimeout(resolve, 700)); controller.abort(); await disconnected
  await new Promise(resolve => setTimeout(resolve, 3500))
  const afterReload = (await request(a, `/conversations?id=${chat.id}`)).data.conversation
  assert.equal(afterReload.status, 'idle'); assert.equal(afterReload.messages.at(-1).role, 'assistant')
  const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: '#336699' } }).png().toBuffer()
  async function photo(cookie, bytes = png, name = 'oda.png') {
    const form = new FormData(); form.set('conversationId', chat.id); form.set('file', new File([bytes], name, { type: 'image/png' }))
    return request(cookie, '/attachments', form)
  }
  assert.equal((await photo(b)).status, 409)
  assert.equal((await photo(a, Buffer.from('not an image'))).status, 400)
  const upload = await photo(a); assert.equal(upload.status, 201)
  const attachment = upload.data.attachment
  assert.equal((await fetch(base + `/api/crm/assistant/attachments?id=${attachment.id}`, { headers: { cookie: a } })).status, 200)
  assert.equal((await fetch(base + `/api/crm/assistant/attachments?id=${attachment.id}`, { headers: { cookie: b } })).status, 404)
  const mediaKey = (await db.query('SELECT "mediaKey" FROM "AssistantAttachment" WHERE id=$1', [attachment.id])).rows[0].mediaKey
  assert.equal((await fetch(base + `/api/media/${mediaKey}`, { headers: { cookie: b } })).status, 403)
  mode = 'property'
  const draftResult = await request(a, '', message(chat.id, 'Bu fotoğraflarla Antalya Konyaaltı satılık daire 3000000 TRY ilanı oluştur'))
  const draft = draftResult.data.conversation.messages.at(-1).draft
  assert.match(draft.when, /fotoğraf: 1/)
  assert.equal((await request(a, '', message(chat.id, '', { confirmToken: draft.token + 'x' }))).status, 400)
  const saveBody = message(chat.id, '', { confirmToken: draft.token })
  const saved = await request(a, '', saveBody)
  const propertyId = saved.data.conversation.messages.at(-1).links[0].href.split('/').at(-1)
  await request(a, '', saveBody)
  const property = (await db.query('SELECT "mainimage", "publishOnWebsite" FROM "Property" WHERE id=$1', [propertyId])).rows[0]
  assert.equal(property.mainimage, mediaKey); assert.equal(property.publishOnWebsite, false)
  assert.equal((await db.query('SELECT count(*) FROM "PropertyImage" WHERE "propertyId"=$1', [propertyId])).rows[0].count, '1')
  assert.equal((await request(a, `/conversations?id=${chat.id}`)).data.attachments.length, 0)
  const more = await photo(a)
  const nextDraft = (await request(a, '', message(chat.id, 'Yeni bir Antalya satılık daire 3000000 TRY ilanı oluştur'))).data.conversation.messages.at(-1).draft
  await request(a, `/attachments?id=${more.data.attachment.id}`, undefined, 'DELETE')
  assert.equal((await request(a, '', message(chat.id, '', { confirmToken: nextDraft.token }))).status, 400)
  assert.equal((await request(a, '', { confirmToken: nextDraft.token })).status, 400)
  assert.equal((await request(a, `/conversations?id=${chat.id}`)).data.conversation.messages.at(-1).cancelled, true)
  await db.query('UPDATE "AssistantConversation" SET status=\'running\',"startedAt"=CURRENT_TIMESTAMP AT TIME ZONE \'UTC\' - INTERVAL \'5 minutes\' WHERE id=$1', [chat.id])
  const recovered = (await request(a, `/conversations?id=${chat.id}`)).data.conversation
  assert.equal(recovered.status, 'idle'); assert.match(recovered.messages.at(-1).content, /kesilmiş/)
  console.log('PASS: persisted history, server-owned context, actor isolation, pending reload, request idempotency, image validation/privacy, signed photo draft, property photo persistence, removed-photo invalidation, stale recovery.')
} finally { await db.end(); await new Promise(resolve => fake.close(resolve)) }
