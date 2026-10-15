import assert from 'node:assert/strict'
import test from 'node:test'
import { formatYmd, resolvePeriod } from '../src/lib/report-period'

// Wednesday 15 October 2026, 01:30 in Istanbul (still 14 October in UTC).
const now = new Date('2026-10-14T22:30:00Z')
const span = (r: { from: Date; to: Date }) => [formatYmd(r.from), formatYmd(new Date(r.to.getTime() - 1))]

test('bu hafta Pazartesi başlar ve bugünü kapsar (İstanbul saati)', () => {
  const r = resolvePeriod('bu-hafta', undefined, undefined, now)
  assert.deepEqual(span(r), ['2026-10-12', '2026-10-15'])
  assert.equal(r.from.toISOString(), '2026-10-11T21:00:00.000Z')
})

test('geçen hafta, bu ay ve geçen ay sınırları', () => {
  assert.deepEqual(span(resolvePeriod('gecen-hafta', undefined, undefined, now)), ['2026-10-05', '2026-10-11'])
  assert.deepEqual(span(resolvePeriod('bu-ay', undefined, undefined, now)), ['2026-10-01', '2026-10-15'])
  assert.deepEqual(span(resolvePeriod('gecen-ay', undefined, undefined, now)), ['2026-09-01', '2026-09-30'])
  assert.deepEqual(span(resolvePeriod('gecen-ay', undefined, undefined, new Date('2026-01-10T09:00:00Z'))), ['2025-12-01', '2025-12-31'])
})

test('özel aralık: ters tarihler düzeltilir, geçersiz tarih bugüne döner, en fazla bir yıl', () => {
  assert.deepEqual(span(resolvePeriod('ozel', '2026-10-10', '2026-10-01', now)), ['2026-10-01', '2026-10-10'])
  assert.deepEqual(span(resolvePeriod('ozel', 'bozuk', undefined, now)), ['2026-10-15', '2026-10-15'])
  const long = resolvePeriod('ozel', '2020-01-01', '2026-10-15', now)
  assert.ok(long.to.getTime() - long.from.getTime() <= 366 * 86400000)
  assert.equal(resolvePeriod('bilinmeyen', undefined, undefined, now).period, 'bu-hafta')
})
