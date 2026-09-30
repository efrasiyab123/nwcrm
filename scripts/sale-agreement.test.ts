import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { emptySaleAgreement, parseAgreement, agreementTotals, agreementSections } from '../src/lib/sale-agreement'
import { generateSaleAgreementPdf } from '../src/lib/sale-agreement-pdf'

function sample() {
  return { ...emptySaleAgreement(), title: 'Test satış ve takas', date: '2026-09-29',
    seller: { name: 'Örnek Satıcı', tc: '10000000001' }, buyers: [{ name: 'Örnek Alıcı', tc: '10000000002' }, { name: 'İkinci Alıcı', tc: '10000000003' }],
    property: { description: 'Konya ili, Meram ilçesi, Örnek Mahallesi, 123 ada, 4 parsel, A1 Blok, 7. kat, 13 numaralı bağımsız bölüm.', value: '8000000' },
    exchange: { description: 'Konya ili, Selçuklu ilçesi, Örnek Mahallesi, 456 ada, 7 parsel, 4. kat, 21 numaralı bağımsız bölüm.', value: '4450000' },
    deposit: '4000', depositTl: '200000', transferPlace: 'Örnek Alıcı, ikinci taşınmazın tapusunu Örnek Satıcı adına devredecektir. Örnek Satıcı, birinci taşınmazın devir haklarını tarafların belirlediği ofiste alıcılar adına eşit hisseli olarak devredecektir.' }
}
test('takas farkı ve mahsup kuru yuvarlaması; ters yönlü fark', () => {
  const d = parseAgreement(sample(), true)
  assert.equal(agreementTotals(d).remaining, 3350000)
  d.exchange.value = '9000000'
  assert.match(agreementSections(d)[2].paragraphs[1], /Örnek Satıcı tarafından Örnek Alıcı/)
  d.kind = 'SALE'
  assert.equal(agreementTotals(d).difference, 8000000)
  assert.equal(agreementSections(d)[1].paragraphs.length, 1)
})
test('eksik taslak kaydolur ama PDF oluşturulamaz; hatalı koşullar engellenir', () => {
  assert.doesNotThrow(() => parseAgreement({ ...emptySaleAgreement(), title: 'Taslak' }))
  assert.throws(() => parseAgreement({ ...emptySaleAgreement(), title: 'Taslak' }, true))
  for (const patch of [{ date: '2026-02-30' }, { paymentDays: '15' }, { buyerOneShare: '100' }, { depositTl: '4000000' }, { property: { description: 'Test', value: '-5' } }, { seller: { name: 'Test', tc: '123' } }]) assert.throws(() => parseAgreement({ ...sample(), ...patch }, true))
})
test('bilinmeyen döviz karşılığında kalan tutar uydurulmaz', () => {
  const d = parseAgreement({ ...sample(), depositTl: '' }, true)
  assert.match(agreementSections(d)[2].paragraphs[2], /taraflarca yazılı olarak/)
  assert.doesNotMatch(agreementSections(d)[2].paragraphs[2], /kalan ödeme .* TL’dir/)
})
test('tek sayfalık örnek ve uzun metnin sayfalara akması', async () => {
  await mkdir('.cache/sale-agreement', { recursive: true })
  const normal = await generateSaleAgreementPdf(parseAgreement(sample(), true))
  await writeFile('.cache/sale-agreement/sample.pdf', normal)
  assert.equal((await PDFDocument.load(normal)).getPageCount(), 1)
  const long = await generateSaleAgreementPdf(parseAgreement({ ...sample(), extraTerms: 'Ek koşul metni; tarafların karşılıklı yükümlülükleri burada açıklanır. '.repeat(50) }, true))
  await writeFile('.cache/sale-agreement/long.pdf', long)
  assert.ok((await PDFDocument.load(long)).getPageCount() > 1)
})
