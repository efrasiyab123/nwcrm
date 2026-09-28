import { test } from 'node:test'
import assert from 'node:assert/strict'
import { normalizeTalep } from '../src/app/(admin)/customers/add/types/talep'
import { searchAddress } from '../src/lib/nominatim'

test('partial assistant demand opens with safe fields without inventing a city', () => {
  const demand = normalizeTalep({ kategori: 'Konut', butceMin: 2500000, customField: 'keep' }, 'legacy-1')
  assert.equal(demand.adresAra, '')
  assert.equal(demand.sehir, '')
  assert.deepEqual(demand.ozellikler, [])
  assert.equal(demand.butceMin, '2500000')
  assert.equal((demand as any).customField, 'keep')
})
test('existing demand details and coordinates survive normalization', () => {
  const demand = normalizeTalep({ id:'a', sehir:'Antalya', ilce:'Konyaaltı', lat:36.8, lng:30.6, radiusKm:2, ozellikler:['Bahçe'], aciklama:'Korunacak' }, 'fallback')
  assert.equal(demand.id, 'a')
  assert.equal(demand.ilce, 'Konyaaltı')
  assert.equal(demand.lat, 36.8)
  assert.equal(demand.radiusKm, 2)
  assert.deepEqual(demand.ozellikler, ['Bahçe'])
  assert.equal(demand.aciklama, 'Korunacak')
})
test('Turkey address lookup sends country and language scope', async () => {
  const previous = globalThis.fetch
  globalThis.fetch = (async (url: string | URL | Request) => {
    const parsed = new URL(String(url))
    assert.equal(parsed.searchParams.get('countrycodes'), 'tr')
    assert.equal(parsed.searchParams.get('accept-language'), 'tr')
    return new Response('[]', {status:200})
  }) as typeof fetch
  try { await searchAddress('Beyhekim', 'tr') } finally { globalThis.fetch = previous }
})
