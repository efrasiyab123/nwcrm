import test from 'node:test'
import assert from 'node:assert/strict'
import { istanbulDateTime, parseIntent, signDraft, verifyDraft, meetingParticipant, planningDate } from '../src/lib/crm-assistant-rules'

test('explicit Turkish weekdays correct a model date using Istanbul local day', () => {
  const monday = new Date('2026-09-28T12:00:00Z')
  assert.equal(planningDate('Ahmet Bey ile çarşamba 17:00', '2026-09-28', monday), '2026-09-30')
  assert.equal(planningDate('haftaya pazartesi toplantı', '', monday), '2026-10-05')
  assert.equal(planningDate('yarın 17:00', '', new Date('2026-09-28T22:00:00Z')), '2026-09-30')
  assert.equal(planningDate('30 Eylül toplantı', '2026-09-30', monday), '2026-09-30')
})

test('meeting guests do not require a customer and ambiguous names do not link a record', () => {
  const guest = meetingParticipant('Ahmet Bey', [])
  assert.equal(guest.participantName, 'Ahmet Bey')
  assert.equal(guest.customerId, undefined)
  assert.equal(meetingParticipant('Ahmet', [{ id: 'a', adSoyad: 'Ahmet A' }, { id: 'b', adSoyad: 'Ahmet B' }]).customerId, undefined)
  assert.equal(meetingParticipant('Ahmet', [{ id: 'a', adSoyad: 'Ahmet A' }]).customerId, 'a')
  const now = Date.parse('2026-09-28T09:00:00Z')
  const signed = signDraft({ actorId: 'a', title: 'Görüşme — Ahmet Bey', dueDate: '2026-09-29T14:00:00.000Z', kind: 'meeting', ...guest }, 'test-secret', now)
  assert.equal(verifyDraft(signed.token, 'a', 'test-secret', now).participantName, 'Ahmet Bey')
  assert.equal(parseIntent({ action: 'plan_task', participantName: 'Ahmet Bey' }).customerQuery, '')
})

test('plans use Istanbul time and reject impossible, past or distant dates', () => {
  const now = Date.parse('2026-09-28T09:00:00Z')
  assert.equal(istanbulDateTime('2026-09-29', '17:00', now), '2026-09-29T14:00:00.000Z')
  for (const [date, time] of [['2026-09-29', '5'], ['2026-09-31', '17:00'], ['2026-09-29', '24:01'], ['2026-09-27', '17:00'], ['2028-01-01', '10:00']]) assert.throws(() => istanbulDateTime(date, time, now))
})
test('draft confirmations are bound to user, content and expiration', () => {
  const now = Date.parse('2026-09-28T09:00:00Z'), secret = 'test-only-secret'
  const signed = signDraft({ actorId: 'a', title: 'Toplantı', dueDate: '2026-09-29T14:00:00.000Z', kind: 'meeting' }, secret, now)
  assert.deepEqual(verifyDraft(signed.token, 'a', secret, now), signed.draft)
  assert.throws(() => verifyDraft(signed.token, 'b', secret, now))
  assert.throws(() => verifyDraft(signed.token, 'a', 'wrong-secret', now))
  assert.throws(() => verifyDraft(signed.token, 'a', secret, now + 16 * 60000))
  const [body, mac] = signed.token.split('.')
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url').toString()), customerId: 'another-customer' })).toString('base64url')
  assert.throws(() => verifyDraft(`${forged}.${mac}`, 'a', secret, now))
})
test('model output only permits the bounded CRM operations', () => {
  const base = { action: 'clarify', query: '', title: '', date: '', time: '', customerQuery: '', kind: 'meeting', question: 'Hangi gün?' }
  assert.equal(parseIntent(base).action, 'clarify')
  assert.throws(() => parseIntent({ ...base, action: 'run_sql' }))
  assert.throws(() => parseIntent({ ...base, query: ['x'] }))
  assert.throws(() => parseIntent({ ...base, title: 'x'.repeat(1001) }))
})

import { quickIntent, validateCustomerInput, explicitCustomerCreate } from '../src/lib/crm-assistant-fast'

test('fast commands distinguish greeting, request search and compound instructions', () => {
  assert.equal(quickIntent('naberrrr')?.action, 'chat')
  assert.equal(quickIntent('Antalyada satılık ev arıyan müşterileri bul')?.action, 'search_customers')
  assert.equal(quickIntent('Satılık ilanları göster')?.action, 'search_properties')
  assert.equal(quickIntent('Selam, Ahmet müşterisini kaydet'), null)
  assert.equal(quickIntent('Antalyada satılık ev arayan müşterileri bul sonra kaydet'), null)
})
test('automatic creation requires an explicit command and user-supplied contact data', () => {
  assert.ok(explicitCustomerCreate('Deniz Tester isimli müşteriyi kaydet'))
  assert.ok(!explicitCustomerCreate('Müşteri kaydetme'))
  const intent = parseIntent({ action: 'create_customer', name: 'Deniz Tester', phone: '0555 876 23 91' })
  assert.equal(validateCustomerInput(intent, ['Deniz Tester isimli müşteriyi kaydet', 'Telefonu 0555 876 23 91']), null)
  assert.ok(validateCustomerInput(intent, ['Deniz Tester hakkında bilgi ver']))
  assert.ok(validateCustomerInput(intent, ['Deniz Tester müşteriyi kaydet']))
  assert.ok(validateCustomerInput({ ...intent, name: 'Uydurma İsim' }, ['Deniz Tester 0555 876 23 91 müşteri olarak kaydet']))
})

import { propertyMatches, requestAllowsProperty } from '../src/lib/crm-assistant-property-search'
test('property search separates Konya from Konyaaltı and sale from description text', () => {
  const row = { title: 'Deniz Manzaralı', city: 'Antalya', district: 'Konyaaltı', type: 'Sale', propertyType: 'Daire' }
  assert.equal(propertyMatches(row, 'Konya satılık'), false)
  assert.equal(propertyMatches(row, 'Antalya satılık'), true)
  assert.equal(propertyMatches({ ...row, type: 'Rent', description: 'satılık evlere yakın' }, 'satılık'), false)
})
test('property suggestions enforce requested location, category, currency and budget', () => {
  const row = { id: 'p', title: 'Daire', type: 'Sale', propertyType: 'Daire', status: 'Active', city: 'Antalya', district: 'Konyaaltı', neighborhood: null, price: 4000000, currency: 'TRY', sqftGross: null, bedrooms: null, bathrooms: null }
  const request = { sehir: 'Antalya', ilce: 'Konyaaltı', kategori: 'Konut', islemTipi: 'Satılık', paraBirimi: 'TRY', butceMax: '5.000.000' }
  assert.equal(requestAllowsProperty(request,row),true)
  assert.equal(requestAllowsProperty(request,{...row,city:'Konya'}),false)
  assert.equal(requestAllowsProperty(request,{...row,currency:'USD'}),false)
  assert.equal(requestAllowsProperty(request,{...row,price:6000000}),false)
})
