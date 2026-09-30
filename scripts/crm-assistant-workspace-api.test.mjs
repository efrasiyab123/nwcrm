// Isolated fixture DB only. Start dev on 3003 with CRM_AI_URL=http://127.0.0.1:11436.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { Client } from 'pg'
import { hash } from 'bcryptjs'
import sharp from 'sharp'
const base = 'http://localhost:3003',
  prefix = `history-${Date.now()}`
const db = new Client({ connectionString: 'postgresql://postgres:postgres@127.0.0.1:55433/postgres' })
let mode = 'chat',
  calls = 0,
  lastPayload
const fake = createServer(async (req, res) => {
  let text = ''
  for await (const chunk of req) text += chunk
  lastPayload = JSON.parse(text)
  calls++
  if (['slow', 'create'].includes(mode)) await new Promise((resolve) => setTimeout(resolve, 3500))
  const intent =
    mode === 'create'
      ? { action: 'create_customer', name: 'Cancel Test', phone: '05551113344' }
      : mode === 'property'
        ? {
            action: 'create_property',
            title: 'Fotoğraflı test ilanı',
            city: 'Antalya',
            district: 'Konyaaltı',
            category: 'Daire',
            transaction: 'Sale',
            price: '3000000',
            currency: 'TRY',
            note: 'Test ilanı',
          }
        : { action: 'chat', question: 'Sohbet geçmişinizle devam ediyoruz.' }
  res.setHeader('content-type', 'application/json')
  res.end(
    JSON.stringify({
      message: { content: JSON.stringify(mode === 'workflow' ? { steps: ['Ahmet müşterisini bul', 'Ahmet için satılık ilanları ara'] } : intent) },
    }),
  )
})
await new Promise((resolve) => fake.listen(11436, '127.0.0.1', resolve))
await db.connect()
async function login(email) {
  const jar = {}
  const take = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const pair = c.split(';')[0],
        i = pair.indexOf('=')
      jar[pair.slice(0, i)] = pair.slice(i + 1)
    }
  }
  const cookies = () =>
    Object.entries(jar)
      .map(([k, v]) => `${k}=${v}`)
      .join('; ')
  const csrf = await fetch(base + '/api/auth/csrf')
  take(csrf)
  const r = await fetch(base + '/api/auth/callback/credentials', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookies() },
    body: new URLSearchParams({ csrfToken: (await csrf.json()).csrfToken, email, password: 'LocalDemo!2026', json: 'true' }),
  })
  take(r)
  if (!r.ok) throw new Error(await r.text())
  return cookies()
}
async function request(cookie, path = '', body, method = body ? 'POST' : 'GET') {
  const r = await fetch(base + '/api/crm/assistant' + path, {
    method,
    headers: { cookie, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) },
    ...(body ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}),
  })
  return { status: r.status, data: await r.json() }
}
const message = (conversationId, text, extra = {}) => ({ conversationId, requestId: randomUUID(), message: text, ...extra })
try {
  const password = await hash('LocalDemo!2026', 10)
  for (const suffix of ['a', 'b'])
    await db.query('INSERT INTO "User" (id,email,"passwordHash",role,"isActive","updatedAt") VALUES ($1,$2,$3,\'User\',true,NOW())', [
      prefix + suffix,
      prefix + suffix + '@example.test',
      password,
    ])
  const a = await login(prefix + 'a@example.test'),
    b = await login(prefix + 'b@example.test')
  await db.query('UPDATE "Property" SET "portfolioAdvisorId"=$1 WHERE id=\'demo-property-1\'', [prefix + 'a'])
  await db.query('UPDATE "Customer" SET "advisorId"=$1 WHERE id=\'demo-customer\'', [prefix + 'a'])
  const wa = await request(a, '/workspace'),
    wb = await request(b, '/workspace')
  assert.equal(wa.status, 200)
  assert.equal(wa.data.properties.length, 1)
  assert.equal(wb.data.properties.length, 0)
  assert.equal(wb.data.customers.length, 0)
  const chat = (await request(a, '/conversations', {}, 'POST')).data.conversation
  mode = 'create'
  const pending = request(a, '', message(chat.id, 'Lütfen Cancel Test isimli kişiyi 05551113344 telefonu ile müşteri olarak kaydet'))
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 100))
    if ((await request(a, '/conversations?id=' + chat.id)).data.conversation.status === 'running') break
  }
  assert.equal((await request(b, '/conversations', { id: chat.id, action: 'cancel' }, 'PATCH')).status, 404)
  assert.equal((await request(a, '/conversations', { id: chat.id, action: 'cancel' }, 'PATCH')).status, 200)
  await pending
  const cancelled = (await request(a, '/conversations?id=' + chat.id)).data.conversation
  assert.equal(cancelled.status, 'idle')
  assert.match(cancelled.messages.at(-1).content, /iptal/)
  assert.equal((await db.query('SELECT count(*) FROM "Customer" WHERE telefon=\'05551113344\'')).rows[0].count, '0')
  await db.query('UPDATE "AssistantConversation" SET status=\'committing\',"startedAt"=NOW() WHERE id=$1', [chat.id])
  assert.equal((await request(a, '/conversations', { id: chat.id, action: 'cancel' }, 'PATCH')).status, 409)
  await db.query('UPDATE "AssistantConversation" SET status=\'idle\',"startedAt"=NULL WHERE id=$1', [chat.id])
  mode = 'workflow'
  const plan = (
    await request(a, '', message(chat.id, 'Ahmet müşterisini bul sonra satılık ilanları ara', { planWorkflow: true }))
  ).data.conversation.messages.at(-1)
  assert.equal(plan.workflow.length, 2)
  const photoIds = []
  for (const color of ['#336699', '#993366', '#336699']) {
    const bytes = await sharp({ create: { width: 32, height: 24, channels: 3, background: color } })
      .png()
      .toBuffer()
    const form = new FormData()
    form.set('conversationId', chat.id)
    form.set('file', new File([bytes], 'oda.png', { type: 'image/png' }))
    const photo = await request(a, '/attachments', form)
    assert.equal(photo.status, 201)
    photoIds.push(photo.data.attachment.id)
  }
  assert.equal(photoIds[0], photoIds[2])
  assert.equal((await request(a, '/attachments', { conversationId: chat.id, ids: [photoIds[1], photoIds[0]] }, 'PATCH')).status, 200)
  assert.deepEqual(
    (await db.query('SELECT id FROM "AssistantAttachment" WHERE "conversationId"=$1 ORDER BY position', [chat.id])).rows.map((r) => r.id),
    [photoIds[1], photoIds[0]],
  )
  assert.equal((await request(b, '/attachments', { conversationId: chat.id, ids: [photoIds[0], photoIds[1]] }, 'PATCH')).status, 409)
  mode = 'property'
  const draft = (await request(a, '', message(chat.id, 'Antalyada satılık 3000000 TRY daire ilan taslağı hazırla'))).data.conversation.messages.at(
    -1,
  ).draft
  assert.ok(draft.fields)
  const revised = (
    await request(
      a,
      '',
      message(chat.id, 'Taslağı düzenle', { reviseToken: draft.token, fields: { rooms: '3+1', sqftGross: '150', sqftNet: '130' } }),
    )
  ).data.conversation.messages.at(-1).draft
  assert.equal(revised.fields.rooms, '3+1')
  const saved = (await request(a, '', message(chat.id, '', { confirmToken: revised.token }))).data.conversation.messages.at(-1)
  const id = saved.links[0].href.split('/').at(-1)
  assert.equal((await db.query('SELECT rooms FROM "Property" WHERE id=$1', [id])).rows[0].rooms, '3+1')
  const row = wa.data.properties[0],
    requestId = randomUUID()
  const changed = await request(a, '/workspace', { action: 'property', requestId, id: row.id, version: row.updatedAt, fields: { price: 3600000 } })
  assert.equal(changed.status, 200)
  assert.equal(
    (await request(a, '/workspace', { action: 'property', requestId, id: row.id, version: row.updatedAt, fields: { price: 3600000 } })).data.id,
    changed.data.id,
  )
  assert.equal((await request(b, '/workspace', { action: 'undo', requestId: randomUUID(), logId: changed.data.id })).status, 400)
  assert.equal((await request(a, '/workspace', { action: 'undo', requestId: randomUUID(), logId: changed.data.id })).status, 200)
  assert.equal((await db.query('SELECT price FROM "Property" WHERE id=$1', [row.id])).rows[0].price, row.price)
  const pdf = await fetch(base + '/api/crm/assistant/presentation?ids=' + row.id, { headers: { cookie: a } })
  assert.equal(pdf.status, 200)
  assert.equal(
    Buffer.from(await pdf.arrayBuffer())
      .subarray(0, 4)
      .toString(),
    '%PDF',
  )
  assert.equal((await fetch(base + '/api/crm/assistant/presentation?ids=' + row.id, { headers: { cookie: b } })).status, 403)
  assert.equal((await request(a, '/workspace', { action: 'preferences', duration: 45, style: 'Sade', checklist: 'Kimlik' })).status, 200)
  assert.equal((await request(a, '/workspace')).data.preference.duration, 45)
  assert.equal((await request(b, '/workspace')).data.preference.duration, undefined)
  const start = new Date(Date.now() + 86400000).toISOString().slice(0, 16)
  const tour = { action: 'tour', requestId: randomUUID(), customerId: 'demo-customer', propertyIds: [row.id], start, slot: 60 }
  assert.equal((await request(a, '/workspace', tour)).status, 200)
  assert.equal((await request(a, '/workspace', tour)).status, 200)
  assert.equal((await db.query('SELECT count(*) FROM "CrmTask" WHERE id=$1', ['tour-' + tour.requestId + '-0'])).rows[0].count, '1')
  assert.equal((await request(b, '/workspace', { ...tour, requestId: randomUUID() })).status, 403)
  console.log(
    'PASS: cancellation/write boundary; private history and photo ordering/deduplication; workflow planning; editable photo draft; scoped workspace/PDF; versioned edit, idempotency, undo; private preferences and tour calendar.',
  )
} finally {
  await db.end()
  await new Promise((resolve) => fake.close(resolve))
}
