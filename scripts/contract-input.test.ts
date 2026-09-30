import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatContractAmount, parseContractAmount, customerContractParty } from '../src/lib/contract-input'

test('Turkish grouping preserves amount, decimals, zero and empty input',()=>{
  for(const value of ['', '0', '1000000', '4450000.50', '0.05']) assert.equal(parseContractAmount(formatContractAmount(value)),value)
  assert.equal(formatContractAmount('1000000.50'),'1.000.000,50')
  assert.equal(parseContractAmount('1.000.000,50 TL'),'1000000.50')
  assert.equal(parseContractAmount('000123'),'123')
  assert.equal(parseContractAmount('12,345'),'12.34')
})
test('Customer mapping keeps personal IDs separate from company tax numbers and allows missing fields',()=>{
  const c={id:'test',adSoyad:'Örnek Kişi',firmaAdi:'Örnek Firma',tcNo:'10000000001',vergiNo:'1234567890',adres:'Örnek Sokak',sehir:'Konya'}
  assert.equal(customerContractParty(c).name,'Örnek Firma')
  assert.equal(customerContractParty(c).tc,'1234567890')
  assert.equal(customerContractParty(c,true).name,'Örnek Kişi')
  assert.equal(customerContractParty(c,true).tc,'10000000001')
  assert.equal(customerContractParty(c).address,'Örnek Sokak, Konya')
  assert.deepEqual(customerContractParty({id:'empty',adSoyad:'Örnek'}),{name:'Örnek',tc:'',address:''})
})
