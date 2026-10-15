import assert from 'node:assert/strict'
import test from 'node:test'
import { daysSince, hasActiveRequest, lastContact } from '../src/lib/dormant-customers'

const base = { createdAt: new Date('2026-08-01T10:00:00Z'), timeline: [], meetings: [], selections: [], offers: [], showings: [], reminders: [] }

test('son temas tüm kaynakların en yenisidir', () => {
  assert.equal(lastContact(base).what, 'Kayıt açıldı')
  const c = lastContact({
    ...base,
    timeline: [{ createdAt: Date.parse('2026-09-10T10:00:00Z'), text: 'Aradım — Ahmet' }],
    meetings: [new Date('2026-09-01T10:00:00Z')],
    showings: [new Date('2026-09-20T10:00:00Z')],
    reminders: ['2026-09-05T10:00:00Z', 'bozuk'],
  })
  assert.equal(c.what, 'Yer gösterildi')
  const n = lastContact({ ...base, timeline: [{ createdAt: Date.parse('2026-10-01T10:00:00Z'), text: 'Aradım, ulaşılamadı — Ahmet' }] })
  assert.equal(n.what, 'Aradım, ulaşılamadı')
})

test('aktif talep ve gün hesabı', () => {
  assert.equal(hasActiveRequest(null), false)
  assert.equal(hasActiveRequest([{ durum: 'Pasif' }]), false)
  assert.equal(hasActiveRequest([{ durum: 'Pasif' }, { islemTipi: 'Satılık' }]), true)
  assert.equal(daysSince(Date.parse('2026-09-15T00:00:00Z'), Date.parse('2026-10-15T12:00:00Z')), 30)
})
