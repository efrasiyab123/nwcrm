export type Party = { name: string; tc: string }
export type AgreementProperty = { description: string; value: string }
export type SaleAgreementData = {
  title: string; date: string; kind: 'SALE' | 'SWAP'; seller: Party; buyers: Party[]
  buyerOneShare: string; property: AgreementProperty; exchange: AgreementProperty
  deposit: string; depositCurrency: 'TRY' | 'EUR' | 'USD'; depositTl: string
  paymentDays: string; transferDays: string; transferPlace: string
  copies: string; witness: string; extraTerms: string
}
export function emptySaleAgreement(): SaleAgreementData {
  return { title: '', date: new Date().toLocaleDateString('sv-SE'), kind: 'SWAP', seller: { name: '', tc: '' },
    buyers: [{ name: '', tc: '' }, { name: '', tc: '' }], buyerOneShare: '50',
    property: { description: '', value: '' }, exchange: { description: '', value: '' },
    deposit: '', depositCurrency: 'EUR', depositTl: '', paymentDays: '7', transferDays: '10',
    transferPlace: '', copies: '3', witness: '', extraTerms: '' }
}
export class AgreementValidationError extends Error {}
export function parseAgreement(input: unknown, complete = false): SaleAgreementData {
  const fail = (message: string): never => { throw new AgreementValidationError(message) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Sözleşme bilgileri geçersiz.')
  const x = input as Record<string, unknown>
  const str = (v: unknown, label: string, max = 160) => {
    if (typeof v !== 'string' || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) return fail(`${label} geçersiz veya çok uzun.`)
    return v.trim()
  }
  const number = (v: unknown, label: string, max = 999999999999, integer = false) => {
    const s = str(v, label, 20)
    if (s && (!/^\d+(\.\d{1,2})?$/.test(s) || Number(s) > max || (integer && !Number.isInteger(Number(s))))) fail(`${label} geçerli bir pozitif sayı olmalı.`)
    return s
  }
  const party = (v: unknown): Party => {
    if (!v || typeof v !== 'object') return fail('Taraf bilgileri geçersiz.')
    const p = v as Record<string, unknown>
    const name = str(p.name, 'Ad soyad', 100), tc = str(p.tc, 'T.C. kimlik numarası', 11)
    if (tc && !/^[1-9]\d{10}$/.test(tc)) fail('T.C. kimlik numarası 11 rakam olmalı.')
    if (complete && (!name || !tc)) fail('Tüm tarafların adı ve T.C. kimlik numarası gerekli.')
    return { name, tc }
  }
  const property = (v: unknown): AgreementProperty => {
    if (!v || typeof v !== 'object') return fail('Taşınmaz bilgileri geçersiz.')
    const p = v as Record<string, unknown>
    return { description: str(p.description, 'Taşınmaz açıklaması', 1800), value: number(p.value, 'Taşınmaz değeri') }
  }
  if (x.kind !== 'SALE' && x.kind !== 'SWAP') fail('Sözleşme türü geçersiz.')
  if (!Array.isArray(x.buyers) || x.buyers.length < 1 || x.buyers.length > 2) fail('Bir veya iki alıcı gerekli.')
  if (!['TRY', 'EUR', 'USD'].includes(String(x.depositCurrency))) fail('Kapora para birimi geçersiz.')
  const d: SaleAgreementData = {
    title: str(x.title, 'Kayıt adı'), date: str(x.date, 'Tarih', 10), kind: x.kind as SaleAgreementData['kind'],
    seller: party(x.seller), buyers: (x.buyers as unknown[]).map(party), buyerOneShare: number(x.buyerOneShare, 'Hisse oranı', 100),
    property: property(x.property), exchange: property(x.exchange), deposit: number(x.deposit, 'Kapora'),
    depositCurrency: x.depositCurrency as SaleAgreementData['depositCurrency'], depositTl: number(x.depositTl, 'Kapora TL karşılığı'),
    paymentDays: number(x.paymentDays, 'Ödeme süresi', 3650, true), transferDays: number(x.transferDays, 'Devir süresi', 3650, true),
    transferPlace: str(x.transferPlace, 'Devir işlemleri', 1200), copies: number(x.copies, 'Nüsha sayısı', 20, true),
    witness: str(x.witness, 'Tanık', 100), extraTerms: str(x.extraTerms, 'Ek koşullar', 4000),
  }
  if (!d.title) fail('Kayıt adı gerekli.')
  if (d.date && (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !Number.isFinite(Date.parse(d.date)) || new Date(d.date).toISOString().slice(0, 10) !== d.date)) fail('Geçerli bir sözleşme tarihi girin.')
  if (d.buyers.length === 2 && (Number(d.buyerOneShare) <= 0 || Number(d.buyerOneShare) >= 100)) fail('İlk alıcının hissesi 0 ile 100 arasında olmalı.')
  if (complete) {
    if (!d.date || !d.property.description || Number(d.property.value) <= 0) fail('Tarih, taşınmaz açıklaması ve değeri gerekli.')
    if (d.kind === 'SWAP' && (!d.exchange.description || Number(d.exchange.value) <= 0)) fail('Takas taşınmazının açıklaması ve değeri gerekli.')
    if (![d.paymentDays, d.transferDays, d.copies].every(v => Number(v) > 0)) fail('Ödeme/devir süreleri ve nüsha sayısı gerekli.')
    if (Number(d.paymentDays) > Number(d.transferDays)) fail('Ödeme süresi, tüm işlemlerin tamamlanacağı süreden uzun olamaz.')
    if (!d.transferPlace) fail('Devir işlemlerinin nasıl yapılacağını yazın.')
    const ids = [d.seller.tc, ...d.buyers.map(p => p.tc)]
    if (new Set(ids).size !== ids.length) fail('Tarafların T.C. kimlik numaraları farklı olmalı.')
    if (Number(d.depositTl) > 0 && Number(d.deposit) <= 0) fail('Kapora TL karşılığı için ödenmiş kapora tutarını girin.')
    if (Number(d.deposit) > 0 && agreementTotals(d).difference === 0) fail('Değer farkı bulunmayan takasta kapora belirtilemez.')
    if (agreementTotals(d).depositTl > agreementTotals(d).difference) fail('Kapora TL karşılığı ödenecek bedelden fazla olamaz.')
  }
  return d
}
export const money = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
export function agreementTotals(d: SaleAgreementData) {
  const difference = Math.round((Number(d.property.value || 0) - (d.kind === 'SWAP' ? Number(d.exchange.value || 0) : 0)) * 100) / 100
  const depositTl = d.depositCurrency === 'TRY' ? Number(d.deposit || 0) : Number(d.depositTl || 0)
  return { signedDifference: difference, difference: Math.abs(difference), depositTl, remaining: Math.round((Math.abs(difference) - depositTl) * 100) / 100 }
}
export function agreementSections(d: SaleAgreementData): { title: string; paragraphs: string[] }[] {
  const buyers = d.buyers.map(p => p.name).join(' ve '), t = agreementTotals(d)
  const shares = d.buyers.length === 1 ? `${buyers} adına tam hisseli olarak` : `${d.buyers[0].name} adına %${money(Number(d.buyerOneShare))}, ${d.buyers[1].name} adına %${money(100 - Number(d.buyerOneShare))} hisseli olarak`
  const payer = t.signedDifference < 0 ? d.seller.name : buyers
  const payee = t.signedDifference < 0 ? d.buyers[0].name : d.seller.name
  const sections = [
    { title: 'MADDE 1 - TARAFLAR', paragraphs: [
      `${d.seller.name}: Birinci gayrimenkulün maliki ve devreden taraf.\nT.C. Kimlik No: ${d.seller.tc}`,
      ...d.buyers.map((p, i) => `${p.name}: ${d.kind === 'SWAP' && i === 0 ? 'İkinci gayrimenkulün maliki ve devreden, birinci gayrimenkulün alıcısı.' : 'Birinci gayrimenkulün alıcısı.'}\nT.C. Kimlik No: ${p.tc}`),
    ] },
    { title: 'MADDE 2 - SÖZLEŞMEYE KONU GAYRİMENKULLER', paragraphs: [
      `Birinci Gayrimenkul: ${d.property.description} Malik: ${d.seller.name}. Taraflarca belirlenen değeri ${money(Number(d.property.value))} TL’dir.`,
      ...(d.kind === 'SWAP' ? [`İkinci Gayrimenkul: ${d.exchange.description} Malik: ${d.buyers[0].name}. Taraflarca belirlenen değeri ${money(Number(d.exchange.value))} TL’dir.`] : []),
    ] },
    { title: `MADDE 3 - ${d.kind === 'SWAP' ? 'TAKAS VE ' : ''}ÖDEME ŞARTLARI`, paragraphs: [
      `Taraflar, birinci gayrimenkulün ${d.seller.name} tarafından ${shares} devredilmesi${d.kind === 'SWAP' ? `, ikinci gayrimenkulün ise ${d.buyers[0].name} tarafından ${d.seller.name} adına müstakil olarak devredilmesi` : ''} konusunda anlaşmışlardır.`,
      t.difference ? `${d.kind === 'SWAP' ? 'İki gayrimenkul arasındaki değer farkı olan' : 'Satış bedeli olan'} ${money(t.difference)} TL, ${payer} tarafından ${payee} tarafına ödenecektir.` : 'Gayrimenkullerin değerleri eşit olup taraflar arasında değer farkı ödemesi yapılmayacaktır.',
      Number(d.deposit) > 0 ? `${payer}, sözleşme kapsamında ${money(Number(d.deposit))} ${d.depositCurrency === 'EUR' ? 'Euro' : d.depositCurrency === 'USD' ? 'ABD Doları' : 'TL'} kapora ödemiştir. ${d.depositCurrency !== 'TRY' && !d.depositTl ? 'Kaporanın TL karşılığı taraflarca yazılı olarak belirlenerek toplam ödemeden mahsup edilecektir.' : `Kaporanın ${money(t.depositTl)} TL karşılığı mahsup edildikten sonra kalan ödeme ${money(t.remaining)} TL’dir.`} Kalan ödeme sözleşme tarihinden itibaren ${d.paymentDays} gün içerisinde tamamlanacaktır.` : `Kapora ödemesi bulunmamaktadır. ${t.difference ? `Ödeme sözleşme tarihinden itibaren ${d.paymentDays} gün içerisinde tamamlanacaktır.` : ''}`,
    ] },
    { title: 'MADDE 4 - TAPU VE DEVİR İŞLEMLERİ', paragraphs: [d.transferPlace, `Taraflar, ödeme ve devir işlemlerinin tamamını sözleşme tarihinden itibaren ${d.transferDays} gün içerisinde sonuçlandırmayı kabul ve taahhüt ederler.`] },
    { title: 'MADDE 5 - TARAFLARIN TAAHHÜDÜ', paragraphs: ['Taraflar, sözleşmede belirtilen gayrimenkullerin devri, ödeme ve diğer yükümlülüklerini eksiksiz yerine getirmeyi kabul ve taahhüt ederler. Devir işlemleri tamamlanıncaya kadar taraflar, diğer tarafın yazılı onayı olmadan sözleşmeye konu gayrimenkulleri üçüncü kişilere devredemez veya satış vaadinde bulunamaz.', ...(d.extraTerms ? [d.extraTerms] : [])] },
    { title: 'MADDE 6 - YÜRÜRLÜK VE İMZA', paragraphs: [`İşbu sözleşme, taraflarca okunarak ${d.date.split('-').reverse().join('/')} tarihinde ${d.copies} nüsha olarak düzenlenmiş ve imza altına alınmıştır.`] },
  ]
  return sections
}
