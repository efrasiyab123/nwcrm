import test from 'node:test'
import assert from 'node:assert/strict'
import { avatarSource } from '../src/lib/avatar'
import { customerFollowUpStatus, followUpScope } from '../src/lib/crm-customer-followup-rules'

test('database images use the authenticated media endpoint; legacy images keep their upload path', () => {
  assert.equal(avatarSource('db_abc-123.png'), '/api/media/db_abc-123.png')
  assert.equal(avatarSource('/uploads/db_abc-123.png'), '/api/media/db_abc-123.png')
  assert.equal(avatarSource('legacy.jpg'), '/uploads/legacy.jpg')
  assert.equal(avatarSource('uploads/legacy.jpg'), '/uploads/legacy.jpg')
  assert.equal(avatarSource('/api/media/db_abc-123.png'), '/api/media/db_abc-123.png')
  assert.equal(avatarSource('https://example.test/avatar.jpg'), 'https://example.test/avatar.jpg')
  assert.equal(avatarSource(null), null)
})

test('a new lead or presentation is due exactly 48 hours later and stays due until reviewed', () => {
  const at = '2026-09-20T10:00:00.000Z'
  assert.equal(customerFollowUpStatus(at, {}, new Date('2026-09-22T09:59:59Z')).status, 'upcoming')
  assert.equal(customerFollowUpStatus(at, {}, new Date('2026-09-22T10:00:00Z')).status, 'due')
  assert.equal(customerFollowUpStatus(at, {}, new Date('2026-10-22T10:00:00Z')).status, 'due')
})

test('closing suppresses reminders; a later interaction starts a new follow-up', () => {
  const state = { reviewedAt: '2026-09-22T12:00:00Z', closedAt: '2026-09-22T12:00:00Z', note: 'Vazgeçti' }
  assert.equal(customerFollowUpStatus('2026-09-20T10:00:00Z', state).status, 'closed')
  const reopened = customerFollowUpStatus('2026-09-23T10:00:00Z', state, new Date('2026-09-24T10:00:00Z'))
  assert.equal(reopened.status, 'upcoming')
  assert.equal(reopened.dueAt, '2026-09-25T10:00:00.000Z')
  assert.equal(reopened.closedAt, null)
  assert.equal(reopened.note, 'Vazgeçti')
})

test('snooze persists the selected date and a new interaction supersedes it', () => {
  const state = { reviewedAt: '2026-09-22T12:00:00Z', dueAt: '2026-09-29T12:00:00Z' }
  assert.equal(customerFollowUpStatus('2026-09-20T10:00:00Z', state, new Date('2026-09-24')).status, 'upcoming')
  assert.equal(customerFollowUpStatus('2026-09-23T10:00:00Z', state).dueAt, '2026-09-25T10:00:00.000Z')
})

test('advisors and accounting remain scoped to their own customers', () => {
  for (const role of ['User', 'Danisman', 'Muhasebe', 'Unknown']) assert.deepEqual(followUpScope({ id: 'mehmet', role }), { advisorId: 'mehmet' })
  for (const role of ['Admin', 'SuperAdmin', 'Manager']) assert.deepEqual(followUpScope({ id: 'boss', role }), {})
})
