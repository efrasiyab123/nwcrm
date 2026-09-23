import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { commissionSplit, money, normalizedPhone } from '../src/lib/crm-workflow'
import { distanceKm } from '../src/lib/geo'
import { scoreTalepWithProperty } from '../src/lib/smart-match/scoring'
import { validateMeeting } from '../src/lib/crm-meetings'
import { validatePropertyOffer } from '../src/lib/customer-property-offers'
import { dueReminders, validatePushSubscription } from '../src/lib/reminder-rules'
import type { StoredTask } from '../src/lib/task-store'

test('reminders target assigned members and change identity after rescheduling', () => {
  const now = Date.parse('2026-09-23T12:00:00Z')
  const task = { id: 'task', title: 'Arama', status: 'NEW', assigneeUserIds: ['member'], dueDate: '2026-09-23T12:10:00Z' } as StoredTask
  assert.equal(dueReminders([task], 'other', 15, now).length, 0)
  assert.equal(dueReminders([task], 'member', 5, now).length, 0)
  const first = dueReminders([task], 'member', 15, now)[0]
  assert.equal(first.stage, 'soon')
  assert.equal(dueReminders([task], 'member', 15, now + 600000)[0].stage, 'due')
  for (const status of ['DONE', 'ARCHIVED'] as const) assert.equal(dueReminders([{ ...task, status }], 'member', 15, now).length, 0)
  assert.equal(dueReminders([{ ...task, dueDate: '2026-09-23' }], 'member', 15, now).length, 0)
  assert.equal(dueReminders([{ ...task, dueDate: '2026-09-23T11:00:00Z' }], 'member', 15, now).length, 0)
  assert.notEqual(dueReminders([{ ...task, dueDate: '2026-09-23T12:11:00Z' }], 'member', 15, now)[0].key, first.key)
})
test('push endpoints cannot target arbitrary internal or external servers', () => {
  const keys = { p256dh: Buffer.alloc(65, 1).toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') }
  assert.equal(validatePushSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys }).auth, keys.auth)
  for (const endpoint of [
    'http://fcm.googleapis.com/test',
    'https://127.0.0.1/private',
    'https://fcm.googleapis.com.attacker.test/x',
    'https://fcm.googleapis.com:444/x',
    'https://user:pass@fcm.googleapis.com/x',
  ])
    assert.throws(() => validatePushSubscription({ endpoint, keys }))
})

test('customer-supplied property permits unknown price and optional photos but rejects malformed values', () => {
  const input = {
    customerId: 'customer',
    title: 'Satılık arsa',
    city: 'Konya',
    propertyType: 'Arsa',
    transactionType: 'SALE',
    currency: 'TRY',
    status: 'NEW',
    photos: [],
    price: '',
    area: '',
  }
  const parsed = validatePropertyOffer(input)
  assert.equal(parsed.price, null)
  assert.equal(parsed.area, null)
  assert.equal(validatePropertyOffer({ ...input, price: '4500000.50' }).price, '4500000.50')
  for (const price of ['-1', '0', 'NaN', '4500.999', '1e8', '1000000000000000']) assert.throws(() => validatePropertyOffer({ ...input, price }))
  assert.throws(() => validatePropertyOffer({ ...input, city: '' }))
  assert.throws(() => validatePropertyOffer({ ...input, area: -50 }))
  assert.throws(() => validatePropertyOffer({ ...input, status: 'fake' }))
  assert.throws(() => validatePropertyOffer({ ...input, photos: ['https://external.example/photo.jpg'] }))
  assert.throws(() => validatePropertyOffer({ ...input, photos: Array(21).fill('/api/media/offer_aabb.jpg') }))
})

test('5 km radius includes nearby properties and excludes distant / missing coordinates', () => {
  const t = { durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Daire', lat: 37.8714, lng: 32.4846, radiusKm: 5, butceMin: '', butceMax: '' }
  const p = {
    id: 'p',
    type: 'Sale',
    propertyType: 'Daire',
    status: 'Active',
    city: 'Konya',
    district: null,
    neighborhood: null,
    price: 3000000,
    currency: 'TRY',
    sqftGross: 140,
    bedrooms: 3,
    bathrooms: 2,
    latitude: 37.88,
    longitude: 32.49,
  }
  assert.ok(distanceKm(t.lat, t.lng, p.latitude, p.longitude) < 5)
  assert.ok(scoreTalepWithProperty(t, p).score > 0)
  assert.equal(scoreTalepWithProperty(t, { ...p, latitude: 38.2 }).score, 0)
  assert.equal(scoreTalepWithProperty(t, { ...p, latitude: null }).score, 0)
  assert.equal(scoreTalepWithProperty(t, p).parts.find((p) => p.key === 'butce')?.matched, true)
})
test('one discussion stores five distinct property outcomes; malformed input is rejected', () => {
  const input = {
    customerId: 'c',
    kind: 'VISIT',
    occurredAt: '2026-09-23T10:00:00Z',
    notes: 'Görüşme özeti',
    properties: ['INTERESTED', 'UNDECIDED', 'NOT_INTERESTED', 'OFFER', 'PURCHASED'].map((outcome, i) => ({
      propertyId: `p${i}`,
      outcome,
      notes: `Yorum ${i}`,
    })),
  }
  assert.equal(validateMeeting(input).properties.length, 5)
  assert.throws(() => validateMeeting({ ...input, properties: [input.properties[0], input.properties[0]] }))
  assert.throws(() => validateMeeting({ ...input, occurredAt: 'bad-date' }))
  assert.throws(() => validateMeeting({ ...input, customerId: '' }))
  assert.throws(() => validateMeeting({ ...input, properties: [{ ...input.properties[0], outcome: 'UNKNOWN' }] }))
})
test('task updates preserve fields, reschedule history, completion, and concurrent writes', async () => {
  const db = await PGlite.create()
  await db.exec(
    'CREATE TABLE "CrmTask" (id TEXT PRIMARY KEY, data JSONB NOT NULL, "customerId" TEXT, "propertyId" TEXT, "meetingId" TEXT, "automationKey" TEXT UNIQUE, "updatedAt" TIMESTAMP NOT NULL);',
  )
  const socket = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 55439, maxConnections: 1 })
  await socket.start()
  process.env.DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:55439/postgres'
  process.env.DATABASE_POOL_SIZE = '1'
  const { prisma } = await import('../src/lib/db')
  try {
    const { createTask, updateTask, listTasks } = await import('../src/lib/task-store')
    const t = await createTask({
      title: 'Müşteri görüşmesi',
      taskType: 'Görüşme',
      description: 'Korunacak not',
      dueDate: '2026-09-24T10:00:00Z',
      createdByUserId: 'test',
      assigneeUserIds: ['test'],
    })
    const done = await updateTask(t.id, { status: 'DONE', title: undefined, description: undefined, dueDate: undefined })
    assert.equal(done?.title, t.title)
    assert.equal(done?.description, t.description)
    assert.equal(done?.dueDate, t.dueDate)
    assert.ok(done?.completedAt)
    const moved = await updateTask(t.id, { status: 'IN_PROGRESS', dueDate: '2026-09-25T11:00:00Z' })
    assert.equal(moved?.completedAt, undefined)
    assert.ok(moved?.history?.some((h) => h.action === 'RESCHEDULED' && h.previousDate === t.dueDate))
    await Promise.all(Array.from({ length: 12 }, (_, i) => createTask({ title: `Parallel ${i}`, taskType: 'Test', createdByUserId: 'test' })))
    assert.equal((await listTasks()).length, 13)
    await createTask({ title: 'Tek otomasyon', taskType: 'Test', createdByUserId: 'test', automationKey: 'unique-event' })
    await assert.rejects(createTask({ title: 'Mükerrer olmamalı', taskType: 'Test', createdByUserId: 'test', automationKey: 'unique-event' }))
    assert.equal((await listTasks()).length, 14)
  } finally {
    await prisma.$disconnect()
    await socket.stop()
    await db.close()
  }
})

test('commission allocation conserves cents and rejects invalid/over-allocated amounts', () => {
  assert.deepEqual(commissionSplit('100000.01', '40000.01'), { commissionTotal: 100000.01, advisorShare: 40000.01, companyShare: 60000 })
  assert.throws(() => commissionSplit(100, 101))
  for (const invalid of [-1, Infinity, NaN, '', null, '0.001']) assert.throws(() => money(invalid))
  assert.equal(normalizedPhone('0555 123 45 67'), normalizedPhone('+90 555 123 45 67'))
})

test('integration credentials are authenticated-encrypted and modified payloads are rejected', async () => {
  process.env.CRM_INTEGRATION_KEY = Buffer.alloc(32, 7).toString('base64')
  const { encrypt, decrypt } = await import('../src/lib/crm-integrations')
  const secret = { refresh_token: 'test-only-token', expiresAt: 123 }
  const encrypted = encrypt(secret)
  assert.deepEqual(decrypt(encrypted), secret)
  assert.ok(!encrypted.includes(secret.refresh_token))
  const changed = Buffer.from(encrypted, 'base64')
  changed[changed.length - 1] ^= 1
  assert.throws(() => decrypt(changed.toString('base64')))
})
