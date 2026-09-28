import test from 'node:test'
import assert from 'node:assert/strict'
import { createCustomerSearch, type SearchableCustomer } from '../src/lib/customer-search'
import { applyCustomerSearch } from '../src/lib/customer-search-where'

const customer: SearchableCustomer = {
  adSoyad: 'İbrahim Işık', firmaAdi: null, telefon: '+90 (532) 123 45 67', telefon2: '0555 111 22 33',
  email: 'ibrahim@example.test', sehir: 'Konya', ilce: 'Selçuklu', mahalle: 'Yazır', etiketler: null, ozelNot: null,
  talepler: [{ kategori: 'Konut', islemTipi: 'Satılık', mahalle: 'Hocacihan', ozellikler: ['Asansör'], aciklama: 'Güney cephe tercih ediyor' }],
}

test('natural Turkish request search handles suffixes, case, word order and ASCII spelling', () => {
  for (const query of ['hocacihan daire isteyen', 'Hocacihan’da daire arayan', "Hocacihan'da satılık ev isteyen müşteriler", 'Hocacihanda daire', 'DAİRE HOCACİHAN', 'hocacihan asansorlu']) {
    assert.equal(createCustomerSearch(query)(customer), true, query)
  }
  assert.equal(createCustomerSearch('hocacihan asansor')(customer), true)
  assert.equal(createCustomerSearch('güney cephe isteyen')(customer), true)
  assert.equal(createCustomerSearch('hocacihan kiralık daire isteyen')(customer), false)
  assert.equal(createCustomerSearch('hocacihan arsa isteyen')(customer), false)
})

test('all requested criteria must belong to one request, not separate requests or residence', () => {
  const split = { ...customer, talepler: [{ mahalle: 'Hocacihan', kategori: 'Arsa' }, { mahalle: 'Yazır', kategori: 'Konut' }] }
  assert.equal(createCustomerSearch('hocacihan daire isteyen')(split), false)
  assert.equal(createCustomerSearch('yazır daire isteyen')(customer), false)
  assert.equal(createCustomerSearch('hocacihan daire isteyen')({ ...customer, talepler: [] }), false)
})

test('names, companies, email and formatted phones still work', () => {
  for (const query of ['ibrahim isik', 'IŞIK', '5321234567', '555 111', 'ibrahim@example.test']) {
    assert.equal(createCustomerSearch(query)(customer), true, query)
  }
  assert.equal(createCustomerSearch('new world')({ ...customer, firmaAdi: 'New World Emlak' }), true)
  assert.equal(createCustomerSearch('')(customer), true)
  assert.equal(createCustomerSearch('mehmet')(customer), false)
})

test('malformed legacy JSON and an empty or punctuation query do not crash or match everything', () => {
  for (const talepler of [null, {}, [null, 42, [], { ozellikler: [null, {}] }]]) {
    assert.equal(createCustomerSearch('hocacihan daire isteyen')({ ...customer, talepler }), false)
  }
  assert.equal(createCustomerSearch('!!!')(customer), false)
  assert.equal(createCustomerSearch('isteyen')(customer), false)
})

test('server search finds later batches and preserves permission and filter scope', async () => {
  const scope = { advisorId: 'advisor-1', durum: 'Aktif' }
  let calls = 0
  const db = { customer: { findMany: async (args: Record<string, unknown>) => {
    calls++
    assert.deepEqual(args.where, scope)
    if (calls === 1) return Array.from({ length: 500 }, (_, i) => ({ ...customer, id: `id-${i}`, talepler: [] }))
    assert.deepEqual(args.cursor, { id: 'id-499' })
    assert.equal(args.skip, 1)
    return [{ ...customer, id: 'later-match' }]
  } } } as unknown as Parameters<typeof applyCustomerSearch>[0]
  assert.deepEqual(await applyCustomerSearch(db, scope, 'hocacihan daire isteyen'), { AND: [scope, { id: { in: ['later-match'] } }] })
  assert.equal(calls, 2)
  assert.equal(await applyCustomerSearch(db, scope, '  '), scope)
  assert.equal(calls, 2)
})
