import test from 'node:test'
import assert from 'node:assert/strict'
import { canonicalListingKind, canonicalPropertyType, categoryOf, listingKindValues, propertyTypeLabel, roomCount, typeValuesOfCategory } from '../src/lib/property-taxonomy'
import { scoreTalepWithProperty } from '../src/lib/smart-match/scoring'
import { validatePropertyOffer } from '../src/lib/customer-property-offers'
import { buildPropertyListWhere, parsePropertyListParams, propertyListQuery } from '../src/lib/property-list-where'

test('subtypes map to their main category whatever the spelling', () => {
  assert.equal(categoryOf('Villa'), 'Konut')
  assert.equal(categoryOf('Dükkan'), 'Ticari')
  assert.equal(categoryOf('Dukkan'), 'Ticari')
  assert.equal(categoryOf('İş yeri'), 'Ticari')
  assert.equal(categoryOf('Tarla'), 'Arsa')
  assert.equal(categoryOf('Ticari'), 'Ticari')
  assert.equal(categoryOf('Fabrika'), 'Ticari')
  assert.equal(categoryOf('bilinmeyen'), null)
  assert.equal(canonicalPropertyType('Müstakil ev'), 'Mustakil Ev')
  assert.equal(canonicalPropertyType('Özel tür'), 'Özel tür')
  assert.equal(propertyTypeLabel('Dukkan'), 'Dükkan')
  assert.ok(typeValuesOfCategory('Ticari').includes('Dukkan'))
})

test('listing kinds and room counts are normalised', () => {
  assert.equal(canonicalListingKind('Sale'), 'Satilik')
  assert.equal(canonicalListingKind(undefined), 'Satilik')
  assert.equal(canonicalListingKind('Rent'), 'Kiralik')
  assert.deepEqual(listingKindValues('Satilik'), ['Satilik', 'Sale', 'Satılık'])
  assert.equal(roomCount('3+1'), 3)
  assert.equal(roomCount('2.5+1'), 2)
  assert.equal(roomCount('Stüdyo (1+0)'), 1)
  assert.equal(roomCount(''), null)
})

const listing = { id: 'p', type: 'Satilik', propertyType: 'Villa', status: 'Active', city: 'Antalya', district: 'Muratpaşa', neighborhood: null, price: 100000, currency: 'USD', sqftGross: 200, bedrooms: null, bathrooms: 2, rooms: '4+1' }

test('a "Konut" request matches a villa; accents and case do not matter', () => {
  const talep = { durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', sehir: 'antalya', ilce: 'Muratpasa', odaMin: '4' }
  const result = scoreTalepWithProperty(talep, { ...listing, currency: 'TRY' })
  const part = (key: string) => result.parts.find((p) => p.key === key)?.matched
  assert.equal(part('kategori'), true)
  assert.equal(part('sehir'), true)
  assert.equal(part('ilce'), true)
  assert.equal(part('oda'), true)
  assert.equal(scoreTalepWithProperty({ ...talep, kategori: 'Ticari' }, { ...listing, currency: 'TRY' }).parts.find((p) => p.key === 'kategori')?.matched, false)
})

test('a TRY budget is compared with a USD listing through the stored rate', () => {
  const talep = { durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', paraBirimi: 'TRY', butceMin: '3.000.000', butceMax: '5.000.000' }
  assert.equal(scoreTalepWithProperty(talep, listing).score, 0, 'no rate: cannot compare')
  const withRate = scoreTalepWithProperty(talep, listing, { TRY: 1, USD: 40 })
  assert.equal(withRate.parts.find((p) => p.key === 'butce')?.matched, true)
  // 3–5 million with the 20% margin is 2.4–6 million: 6.4 million is out, and so is the listing.
  assert.equal(scoreTalepWithProperty(talep, listing, { TRY: 1, USD: 64 }).parts.find((p) => p.key === 'butce')?.matched, false)
  assert.equal(scoreTalepWithProperty(talep, listing, { TRY: 1, USD: 64 }).score, 0)
})

test('matching rules: budget ±20%, location and category are required', () => {
  const base = { id: 'p', type: 'Satilik', propertyType: 'Daire', status: 'Active', city: 'Konya', district: 'Selçuklu', neighborhood: null, price: 5000000, currency: 'TRY', sqftGross: 120, bedrooms: 3, bathrooms: 1 }
  const talep = { durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', sehir: 'Konya', ilce: 'Selçuklu', paraBirimi: 'TRY', butceMax: '5.000.000' }
  assert.ok(scoreTalepWithProperty(talep, base).score >= 50)
  assert.ok(scoreTalepWithProperty(talep, { ...base, price: 4200000 }).score >= 50, '4.2M is within 20% of 5M')
  assert.equal(scoreTalepWithProperty(talep, { ...base, price: 2000000 }).score, 0, 'a 5M budget is not shown a 2M listing')
  assert.equal(scoreTalepWithProperty(talep, { ...base, price: 6500000 }).score, 0)
  assert.equal(scoreTalepWithProperty(talep, { ...base, district: 'Meram' }).score, 0, 'other district')
  assert.ok(scoreTalepWithProperty({ ...talep, ilce: 'Meram, Selçuklu' }, base).score >= 50, 'any listed district')
  assert.equal(scoreTalepWithProperty({ ...talep, ilce: '' }, { ...base, city: 'Ankara' }).score, 0, 'other city')
  const land = { ...talep, kategori: 'Arsa' }
  assert.equal(scoreTalepWithProperty(land, { ...base, propertyType: 'Sanayi Sitesi' }).score, 0, 'land request, industrial unit')
  assert.equal(scoreTalepWithProperty(land, base).score, 0, 'land request, flat')
  assert.ok(scoreTalepWithProperty(land, { ...base, propertyType: 'Konut Imarli Arsa' }).score >= 50)
})

test('offered property accepts taxonomy types and an optional map position', () => {
  const input = { customerId: 'c', title: 'Tarla', transactionType: 'SALE', propertyType: 'Tarla', city: 'Konya', currency: 'TRY', status: 'NEW', photos: [] }
  assert.equal(validatePropertyOffer(input).latitude, null)
  assert.equal(validatePropertyOffer({ ...input, propertyType: 'Fabrika', latitude: 37.87, longitude: 32.49 }).latitude, 37.87)
  assert.throws(() => validatePropertyOffer({ ...input, latitude: 37.87 }))
  assert.throws(() => validatePropertyOffer({ ...input, latitude: 137, longitude: 32 }))
  assert.throws(() => validatePropertyOffer({ ...input, propertyType: 'Uzay gemisi' }))
})

test('listing filters build one query and keep old links working', () => {
  const old = parsePropertyListParams({ filter: 'sale' })
  assert.equal(old.kind, 'Satilik')
  assert.equal(parsePropertyListParams({ filter: 'sold' }).archive, true)
  const p = parsePropertyListParams({ category: 'Ticari', city: 'Konya', minPrice: '1.000.000', rooms: '3+1', features: 'Jakuzi,Uydurma', page: '3', view: 'map' })
  assert.equal(p.minPrice, 1000000)
  assert.deepEqual(p.features, ['Jakuzi'])
  assert.equal(p.page, 3)
  assert.equal(p.view, 'map')
  const where = JSON.stringify(buildPropertyListWhere(p))
  assert.match(where, /"deletedAt":null,"status":\{"not":"Sold"\}/)
  assert.match(where, /Dukkan/)
  assert.match(where, /"gte":1000000/)
  assert.match(where, /featuresInterior/)
  assert.equal(propertyListQuery({ city: 'Konya', page: '3' }, { page: null, view: 'map' }), '?city=Konya&view=map')
})
