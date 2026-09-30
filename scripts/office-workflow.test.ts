import test from 'node:test'
import assert from 'node:assert/strict'
import { installmentPlan, syncNoteAmounts } from '../src/lib/installment-plan'
import { validateMeeting } from '../src/lib/crm-meetings'
import { normalizeWorkflowStatus } from '../src/lib/spk-valuation-status'
import { OFFICE_DEFAULTS } from '../src/lib/office-roles'
import { scoreTalepWithProperty } from '../src/lib/smart-match/scoring'
import { parseDocumentDraft, documentBody } from '../src/lib/document-draft'
import { DOCUMENT_CATALOG, emptyDocument } from '../src/lib/document-catalog'
test('installments preserve cents in both directions and after changing count', () => {
  let a = syncNoteAmounts({ months: '3' }, 'total', '100')
  assert.equal(a.monthly, '33.33')
  assert.deepEqual(installmentPlan(a.total, a.months), { total: 100, count: 3, regular: 33.33, last: 33.34 })
  a = syncNoteAmounts(a, 'months', '6')
  assert.equal(a.total, '100')
  assert.equal(a.monthly, '16.66')
  a = syncNoteAmounts(a, 'monthly', '25.50')
  assert.equal(a.total, '153.00')
  assert.ok(a.amountWords.includes('yüz elli üç'))
  assert.equal(installmentPlan('100', '0'), null)
  assert.equal(installmentPlan('100', '1.5'), null)
  assert.equal(installmentPlan('0.01', '120'), null)
})
test('saved note and preview retain exact total with rounding', () => {
  const d = emptyDocument(DOCUMENT_CATALOG.find((t) => t.id === 'ozel_senet')!)
  d.answers = syncNoteAmounts({ months: '3' }, 'total', '100')
  const parsed = parseDocumentDraft(d)
  assert.equal(parsed.answers.total, '100')
  assert.equal(parsed.answers.monthly, '33.33')
  assert.ok(documentBody(parsed).includes('100 Türk Lirasını'))
  const old = { ...d, answers: { monthly: '50', months: '12' } }
  assert.equal(parseDocumentDraft(old).answers.total, '600.00')
})
test('followup rejects dates before meeting and retains assignment', () => {
  const m = {
    customerId: 'c',
    kind: 'CALL',
    occurredAt: '2026-09-29T09:00:00Z',
    notes: 'Test',
    properties: [],
    followup: { dueDate: '2026-09-30T09:00:00Z', title: 'Ara', assigneeId: 'u' },
  }
  assert.equal(validateMeeting(m).followup?.assigneeId, 'u')
  assert.throws(() => validateMeeting({ ...m, followup: { ...m.followup, dueDate: '2026-09-28' } }))
})
test('valuation stages retain their exact identity', () => {
  for (const s of ['DRAFT', 'ASSIGNED', 'IN_PROGRESS', 'REPORT_READY', 'DELIVERED'] as const) assert.equal(normalizeWorkflowStatus(s), s)
})
test('employee role templates cannot manage payouts or assign permissions', () => {
  for (const role of ['Danisman', 'Asistan', 'Ekspertiz']) {
    assert.ok(!OFFICE_DEFAULTS[role].includes('*'))
    assert.ok(!OFFICE_DEFAULTS[role].includes('finans.hakedis.duzenle'))
    assert.ok(!OFFICE_DEFAULTS[role].some((p) => p.startsWith('personel.')))
  }
})
test('matching excludes incompatible transaction or budget currency', () => {
  const t = { islemTipi: 'Satılık', kategori: 'Daire', sehir: 'Konya', paraBirimi: 'TRY', butceMax: '100000' }
  const p = {
    id: 'p',
    type: 'Sale',
    propertyType: 'Daire',
    status: 'Active',
    city: 'Konya',
    district: null,
    neighborhood: null,
    price: 100000,
    currency: 'USD',
    sqftGross: 100,
    bedrooms: 3,
    bathrooms: 1,
  }
  assert.equal(scoreTalepWithProperty(t, p).score, 0)
  assert.equal(scoreTalepWithProperty(t, { ...p, currency: 'TRY', type: 'Rent' }).score, 0)
})
