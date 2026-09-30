import test from 'node:test'
import assert from 'node:assert/strict'
import { customerDemandReport, demandReportQuery, formatDemandReport } from '../src/lib/customer-demand-report'
import { createCustomerSearch } from '../src/lib/customer-search'
const demand = { kategori: 'Konut', ilce: 'Selçuklu', sehir: 'Konya', durum: 'Aktif' }
const customer = { adSoyad:'Test', firmaAdi:null, telefon:'', telefon2:null, email:'', sehir:null, ilce:null, mahalle:null, etiketler:null, ozelNot:null, talepler:[demand] }
test('exact reported Turkish search finds a recorded demand, never a residential address', () => {
  const search = createCustomerSearch('bana selçukluda ev arıyan müşterileri göster')
  assert.equal(search(customer),true)
  assert.equal(search({...customer,talepler:[],ilce:'Selçuklu'}),false)
  assert.equal(createCustomerSearch('bana selçukluda ev arıyan müşterileri listele')(customer),true)
})
test('regional question becomes aggregation with housing constraint, not customer search', () => {
  assert.equal(demandReportQuery('en çok hangi bölgeden ev arıyorlar müşteriler'),'ev')
  assert.equal(demandReportQuery('En çok hangi bölgede kiralık ev talebi var?'),'kiralik ev')
  assert.equal(demandReportQuery('bana selçukluda ev arıyan müşterileri göster'),null)
  assert.equal(demandReportQuery('Ahmet müşterisini bul'),null)
})
test('report scans beyond page 500, scopes every read and deduplicates customers per region', async () => {
  const scope = {advisorId:'own'}
  let calls=0
  const db = {customer:{findMany:async(args:any)=>{
    assert.deepEqual(args.where,scope)
    if (++calls===1) return Array.from({length:500},(_,i)=>({id:String(i),talepler:[]}))
    assert.deepEqual(args.cursor,{id:'499'})
    return [{id:'late',talepler:[demand,demand,{...demand,ilce:'Meram'}]},
      {id:'other',talepler:[{...demand,durum:'Pasif'}]}, {id:'bad',talepler:[null,42,{}]}]
  }}} as unknown as Parameters<typeof customerDemandReport>[0]
  const report=await customerDemandReport(db,scope,'ev')
  assert.equal(report.total,503)
  assert.equal(report.withDemands,1)
  assert.equal(report.matching,1)
  assert.equal(report.located,1)
  assert.equal(report.groups.length,2)
  assert.equal(report.groups[0].count,1)
  assert.match(formatDemandReport(report,'ev'),/502 tanesinde aktif talep yok/)
})
test('empty demand coverage explains missing data without inventing a popular region', async()=>{
  const db={customer:{findMany:async()=>[{id:'empty',talepler:null}]}} as unknown as Parameters<typeof customerDemandReport>[0]
  const report=await customerDemandReport(db,{},'ev')
  assert.match(formatDemandReport(report,'ev'),/0 tanesinde aktif talep/)
  assert.equal(report.groups.length,0)
})
