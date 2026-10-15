import assert from 'node:assert/strict'
import test from 'node:test'
import { findExchangeMatches, offerCategory, roomsFromText, type ExchangeCustomer, type OfferLike } from '../src/lib/exchange-match'

const offer = (id: string, district: string, price: number, rooms = '3+1'): OfferLike => ({
  id, title: `${district} ${rooms}`, transactionType: 'SALE', propertyType: 'Daire', city: 'Konya', district, neighborhood: '', price, currency: 'TRY', area: 120, rooms,
})
const want = (id: string, ilce: string, takasTeklifId?: string) => ({
  id, durum: 'Aktif', islemTipi: 'Satılık', kategori: 'Konut', sehir: 'Konya', ilce, butceMin: '2.000.000', butceMax: '4.000.000', odaMin: '2', ...(takasTeklifId ? { takasTeklifId } : {}),
})

test('oda ve kategori dönüşümü', () => {
  assert.equal(roomsFromText('3+1'), 3)
  assert.equal(roomsFromText('Stüdyo'), 1)
  assert.equal(roomsFromText(''), null)
  assert.equal(offerCategory('Dükkan'), 'Ticari')
  assert.equal(offerCategory('Tarla'), 'Arsa')
  assert.equal(offerCategory('Villa'), 'Konut')
})

test('karşılıklı takas ve verilen mülke uygun alıcılar bulunur', () => {
  const offers = new Map([
    ['oA', offer('oA', 'Meram', 3000000)],
    ['oB', offer('oB', 'Selçuklu', 3200000)],
    ['oC', offer('oC', 'Karatay', 9000000)],
  ])
  const customers: ExchangeCustomer[] = [
    { id: 'A', name: 'A', talepler: [want('tA', 'Selçuklu', 'oA')] }, // gives Meram, wants Selçuklu
    { id: 'B', name: 'B', talepler: [want('tB', 'Meram', 'oB')] }, // gives Selçuklu, wants Meram
    { id: 'C', name: 'C', talepler: [want('tC', 'Meram', 'oC')] }, // gives an expensive Karatay flat
    { id: 'D', name: 'D', talepler: [want('tD', 'Meram')] }, // plain buyer in Meram
  ]
  const { mutual, buyers } = findExchangeMatches(customers, offers)
  assert.equal(mutual.length, 1)
  assert.deepEqual([mutual[0].a.customerId, mutual[0].b.customerId].sort(), ['A', 'B'])
  const forA = buyers.find((b) => b.link.customerId === 'A')!
  assert.deepEqual(forA.buyers.map((b) => b.customerId).sort(), ['B', 'C', 'D'], 'everyone looking in Meram within budget')
  const forC = buyers.find((b) => b.link.customerId === 'C')!
  assert.equal(forC.buyers.length, 0, 'over budget offer has no buyers')
})
