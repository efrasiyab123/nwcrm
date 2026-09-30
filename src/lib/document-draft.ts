import { syncNoteAmounts } from './installment-plan'
import { getDocumentTemplate, type DocumentDraft } from './document-catalog'
import { AgreementValidationError, money, parseAgreement } from './sale-agreement'

export function isCatalogDocument(v: unknown): v is DocumentDraft { return !!v && typeof v === 'object' && 'documentType' in v && v.documentType === 'catalog' }
export function parseStoredDocument(v: unknown, complete = false) { return isCatalogDocument(v) ? parseDocumentDraft(v, complete) : parseAgreement(v, complete) }
export function parseDocumentDraft(v: unknown, complete = false): DocumentDraft {
  const fail = (s: string): never => { throw new AgreementValidationError(s) }
  if (!isCatalogDocument(v)) fail('Belge bilgileri geçersiz.')
  let x = v as DocumentDraft
  const template = getDocumentTemplate(x.templateId)
  if (!template || template.mode) fail('Belge türü geçersiz.')
  const t = template!
  const str = (s: unknown, max = 2000) => {
    if (typeof s !== 'string' || s.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s)) return fail('Bir alan geçersiz veya çok uzun.')
    return s.trim()
  }
  const date = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s
  if (!Array.isArray(x.parties) || x.parties.length !== t.parties.length || !x.answers || typeof x.answers !== 'object' || Array.isArray(x.answers)) fail('Taraf veya soru bilgileri eksik.')
  const parties = x.parties.map((p, i) => {
    if (!p || typeof p !== 'object') return fail('Taraf bilgileri geçersiz.')
    const r = { name: str(p.name, 120), tc: str(p.tc, 11), address: str(p.address, 500) }
    const optional = t.parties[i].includes('(varsa)')
    if (r.tc && !/^\d{10,11}$/.test(r.tc)) fail('T.C. / vergi numarası 10 veya 11 rakam olmalı.')
    if (complete && (!optional || r.name) && (!r.name || !r.tc || !r.address)) fail(`${t.parties[i]} için ad/unvan, kimlik/vergi no ve adres gerekli.`)
    return r
  })
  if (t.id === 'ozel_senet') {
    const source = x.answers.amountSource === 'monthly' || !x.answers.total ? 'monthly' : 'total'
    x = { ...x, answers: syncNoteAmounts(x.answers, source, x.answers[source] || '') }
  }
  const answers: Record<string, string> = {}
  for (const field of t.fields) {
    const value = str(x.answers[field.key] ?? '', field.type === 'textarea' ? 3000 : 600)
    if (complete && field.required && !value) fail(`${field.label} gerekli.`)
    if (value && field.type === 'date' && !date(value)) fail(`${field.label} geçerli bir tarih olmalı.`)
    if (value && field.type === 'number' && (!/^\d+(\.\d{1,2})?$/.test(value) || Number(value) > 999999999999)) fail(`${field.label} geçerli bir sayı olmalı.`)
    answers[field.key] = value
  }
  if (t.id === 'ozel_senet') answers.amountSource = x.answers.amountSource || 'monthly'
  const d: DocumentDraft = { documentType: 'catalog', templateId: t.id, title: str(x.title, 160), date: str(x.date, 10), property: str(x.property, 2400), parties, answers, body: str(x.body, 12000) }
  if (!d.title) fail('Kayıt adı gerekli.')
  if (d.date && !date(d.date)) fail('Belge tarihi geçersiz.')
  if (complete && (!d.date || !d.property)) fail('Belge tarihi ve taşınmaz bilgileri gerekli.')
  if (complete) {
    if (answers.start && answers.end && answers.end < answers.start) fail('Bitiş tarihi başlangıçtan önce olamaz.')
    if (t.id === 'tahliye_taahhut' && (answers.delivery >= d.date || answers.evacuation <= d.date)) fail('Taahhüt tarihi teslimden sonra, tahliye tarihi taahhüt tarihinden sonra olmalı.')
    if (['konut_kira','isyeri_kira'].includes(t.id) && Number(answers.deposit) > 3 * Number(answers.rent)) fail('Güvence üç aylık kira bedelini aşamaz.')
    if (['konut_kira','isyeri_kira','arsa_kira','hasilat_kira'].includes(t.id) && Number(answers.rent) <= 0) fail('Kira bedeli sıfırdan büyük olmalı.')
    if (t.id === 'ozel_senet' && (!Number.isInteger(Number(answers.months)) || Number(answers.months) < 1 || Number(answers.months) > 120 || Number(answers.monthly) <= 0 || answers.due < d.date)) fail('Senet için pozitif tutar, 1–120 arasında tam ay sayısı ve geçerli vade gerekli.')
    if (t.id === 'depozito_iade' && Number(answers.deduction) > Number(answers.deposit)) fail('Kesinti, depozito tutarından fazla olamaz.')
  }
  return d
}
export const DOCUMENT_SOURCES = [
  { label: 'Ticaret Bakanlığı - taşınmaz ticareti ve sözleşmeler', url: 'https://antalya.ticaret.gov.tr/basvurular/tasinmaz-ticareti-yetki-belgesi-verilmesi' },
  { label: 'İEKO - sözleşme örnekleri', url: 'https://www.ieko.org.tr/tr/sozlesme-ornekleri' },
  { label: 'Türk Borçlar Kanunu (6098)', url: 'https://www.mevzuat.net/DigerMevzuat/kanun6098.aspx' },
  { label: 'Türk Ticaret Kanunu m.776 - bono unsurları', url: 'https://www.turkhukuksitesi.com/mevzuat.php?mid=11927' },
  { label: 'Milli Emlak - başvuru dilekçeleri', url: 'https://kirikkale.csb.gov.tr/milli-emlak-basvuru-dilekceleri-i-106892' },
  { label: 'Ankara Belediyesi - imar başvuru dilekçeleri', url: 'https://www.ankara.bel.tr/dokumanlar/dilekceler/imar-hizmet-basvuru-dilekceleri' },
]
export function documentNotice(id: string) {
  if (['alim_satim','satis_takas','kat_karsiligi'].includes(id)) return 'Bu çıktı hazırlık taslağıdır. Taşınmaz satışı / satış vaadi ve arsa payı devri içeren işlemlerde gerekli resmî şekil ve noter/tapu işlemlerinin yerini tutmaz.'
  if (id === 'ozel_senet') return 'Senet ve kefalet özel şekil şartlarına tabidir. PDF hazırlanması imza, el yazısı veya gereken eş rızası işlemlerini tamamlamaz. Kira teminatı için kullanmadan önce uygunluğu kontrol edilmelidir.'
  if (id === 'tahliye_taahhut') return 'Tahliye taahhüdü kiralananın tesliminden sonra düzenlenmelidir. Gerçek teslim, düzenleme ve tahliye tarihlerini girin.'
  if (id === 'kira_artis_ihtar') return 'Artış oranı otomatik olarak yasal kabul edilmez. Sözleşmenin süresi, ilgili dönem ve TBK m.344 kapsamındaki sınırlar kontrol edilmelidir. PDF indirmek tebligat yerine geçmez.'
  return ''
}
export function documentBody(d: DocumentDraft): string {
  if (d.body.trim()) return d.body
  const a = d.answers, id = d.templateId, first = d.parties[0]?.name || '[Birinci taraf]', second = d.parties[1]?.name || '[İkinci taraf]'
  const value = (key: string) => a[key] || '[Doldurulacak]'
  const dt = (s: string) => s ? s.split('-').reverse().join('/') : '[Tarih]'
  if (['konut_kira','isyeri_kira','arsa_kira','hasilat_kira'].includes(id)) return [
    `1. KONU VE SÜRE\n${first}, yukarıda tanımlanan taşınmazı ${second} kullanımına ${dt(a.start)} tarihinden başlayarak ${value('duration')} süreyle bırakmayı; kiracı da kararlaştırılan kira bedelini ödemeyi kabul eder. Kullanım amacı: ${value('use')}.`,
    `2. BEDEL VE ÖDEME\nKararlaştırılan kira bedeli ${money(Number(a.rent || 0))} TL’dir. Ödeme dönemi ve günü: ${value('period')}. Ödeme yöntemi: ${value('method')}.`,
    `3. TESLİM VE KULLANIM\nKiraya veren, taşınmazı kararlaştırılan kullanıma elverişli olarak teslim eder. Kiracı özenli kullanım, olağan temizlik ve kullanım giderlerini yerine getirir; önemli arıza ve ayıpları kiraya verene bildirir. Olağan yıpranma, kiracının kusuruyla verilen zarardan ayrı değerlendirilir.`,
    `4. GÜVENCE VE DEMİRBAŞ\nKararlaştırılan güvence ${money(Number(a.deposit || 0))} TL’dir. ${['konut_kira','isyeri_kira'].includes(id) ? 'Güvencenin yatırılması, korunması ve iadesinde TBK m.342 uygulanır.' : 'Güvencenin iadesi, tarafların karşılıklı borçlarının ve teslim durumunun değerlendirilmesiyle yapılır.'} Demirbaşlar ve teslim durumu: ${a.fixtures || 'Ayrı teslim tutanağında gösterilir.'}`,
    id === 'hasilat_kira' ? `5. ÜRÜN VE HASILAT\nÜrün, hesap dönemi ve paylaşım yöntemi: ${value('revenue')}. Taraflar hasılat kayıtlarını birbirine sunar; kullanım ve işletme şartları bu açıklamaya göre uygulanır.` : `5. DEĞİŞİKLİK VE SONA ERME\nAlt kira, kira devri ve taşınmazdaki değişikliklerde kanunun gerektirdiği izinler alınır. Yenileme, bedel değişikliği ve sona ermede uygulanabilir emredici hükümler saklıdır; sürenin dolması tek başına kanunun tanımadığı bir tahliye hakkı oluşturmaz.`,
    '6. SON HÜKÜMLER\nEk koşullar tarafların mutabakatıyla yazılı hale getirilir. Kanunun emredici hükümlerine aykırı kayıtlar uygulanmaz. Taraflar bu metni ve eklerini okuyarak imzalar ve birer nüsha alır.',
  ].join('\n\n')
  switch (id) {
    case 'tahliye_taahhut': return `${second} olarak, yukarıdaki taşınmazı ${dt(a.delivery)} tarihinde teslim aldıktan sonra, ${dt(a.evacuation)} tarihinde boşaltıp anahtarları ${first} tarafına teslim etmeyi, ${dt(d.date)} tarihinde kendi irademle yazılı olarak taahhüt ederim. Kanundan doğan haklar saklıdır.`
    case 'kira_artis_ihtar': return `${second} dikkatine;\n${dt(a.contractDate)} tarihli kira ilişkisine konu taşınmazın mevcut kira bedeli ${value('oldRent')} TL’dir. ${dt(a.effective)} tarihinde başlayacak dönem için bildirilen bedel ${value('newRent')} TL’dir. Dayanak ve hesaplama: ${value('basis')}. Bu bildirim, uygulanabilir kanuni sınırlar ve tarafların kanuni hakları saklı kalmak üzere yapılmaktadır.`
    case 'ozel_senet': return `BONO\nİşbu bono karşılığında ${dt(a.due)} vadesinde, ${value('paymentPlace')} ödeme yerinde, ${first} veya emrine ${money(Number(a.total || Number(a.monthly || 0) * Number(a.months || 0)))} Türk Lirasını (${value('amountWords')}) kayıtsız ve şartsız ödeyeceğim.\nDüzenleme yeri: ${value('issuePlace')}\nDüzenleme tarihi: ${dt(d.date)}\nDüzenleyen / borçlu: ${second}`
    case 'kat_karsiligi': return `1. PROJE\n${first} ile ${second}, belirtilen arsa üzerinde ${value('project')} işinin gerçekleştirilmesine ilişkin koşulları görüşmüştür.\n\n2. PAYLAŞIM\nBağımsız bölüm ve arsa payı dağılımı: ${value('shares')}.\n\n3. TESLİM VE TEKNİK ŞARTLAR\nÖngörülen teslim: ${dt(a.delivery)}. Teknik şartname ve ekler: ${value('specification')}.\n\n4. GİDERLER\nMasraf ve yükümlülüklerin paylaşımı: ${value('costs')}.\n\n5. RESMÎ İŞLEM\nBu metin noter/tapu işlemleri öncesi hazırlık taslağıdır. Arsa payı devri, ruhsat, teminat, gecikme ve fesih hükümleri resmî sözleşmede somut projeye göre düzenlenir; bu çıktı tek başına tapu devri sağlamaz.`
    case 'yer_gosterme': return `${first}, yukarıda tanımlanan taşınmazı ${dt(a.visitDate)} günü saat ${value('visitTime')} itibarıyla ${second} eşliğinde ${value('purpose')} amacıyla görmüştür. Gösterim notları: ${a.notes || 'Yok.'}\nBu belge gösterim kaydıdır. Salt yer gösterme için ücret alınmaz; varsa aracılık hizmet bedeli ilgili yazılı sözleşme ve mevzuat çerçevesinde değerlendirilir.`
    case 'emlak_kayit_formu': return `İşlem / talep: ${value('purpose')}\nBütçe / bedel: ${value('budget')}\nÖzellikler: ${value('features')}\nGörüşme notları: ${a.notes || 'Yok.'}\nBu form müşteri veya portföy bilgilerinin kaydı içindir; satış, kiralama veya münhasır aracılık taahhüdü oluşturmaz.`
    case 'imar_isteme': return `${value('authority')}\nKonu: ${value('subject')}\nYukarıda tanımlanan taşınmazın imar durumu ve uygulanabilir plan koşulları hakkında tarafıma bilgi/belge verilmesini talep ediyorum. ${value('request')}\nBaşvurumun değerlendirilmesini ve sonucun bildirilmesini arz ederim.\nEkler: ${a.attachments || 'Yok.'}`
    case 'hazine_satin_alma': case 'hazine_hisse_talep': return `${value('authority')}\nKonu: ${value('subject')}\nYukarıda belirtilen taşınmaz${id === 'hazine_hisse_talep' ? `daki Hazine payının, mevcut hissem ve talep ettiğim pay (${value('share')}) dikkate alınarak` : 'ın'} mevzuat kapsamında satışa uygunluğunun ve satın alma talebimin değerlendirilmesini istiyorum. ${value('request')}\nSonucun tarafıma bildirilmesini arz ederim.\nEkler: ${a.attachments || 'Yok.'}`
    case 'anahtar_teslim': return `${first}, taşınmaza ait ${value('keys')} anahtarları ${second} tarafına teslim etmiştir. Sayaç bilgileri: ${value('meters')}. Teslim durumu: ${value('condition')}. Taraflar teslim kaydını birlikte kontrol ederek imzalamıştır. Bu tutanakta yazılmayan alacaklar için genel bir ibra verilmemektedir.`
    case 'demirbas_teslim': return `Teslim edilen demirbaşlar:\n${value('inventory')}\nEksik / hasar: ${a.defects || 'Bildirilmedi.'}\n${first} teslim etmiş, ${second} belirtilen durumları kontrol ederek teslim almıştır. Bu tutanak ilgili sözleşmenin eki olarak düzenlenmiştir.`
    case 'depozito_iade': return `Alınan güvence: ${value('deposit')} TL. Kararlaştırılan kesinti: ${value('deduction')} TL. Kesinti açıklaması: ${value('reason')}. İade tutarı: ${money(Number(a.deposit || 0) - Number(a.deduction || 0))} TL. İade yöntemi / referansı: ${value('method')}.\nTaraflar belirtilen güvence hesabını ve iade işlemini bu tutanakla kayıt altına alır. Bu metin yalnızca yazılı tutar ve kalemleri kapsar.`
    case 'kira_fesih': return `Taraflar ${dt(a.contractDate)} tarihli kira ilişkisini ${dt(a.end)} itibarıyla karşılıklı anlaşarak sona erdirmeyi kabul eder. Hesaplaşma: ${value('settlement')}. Teslim koşulları: ${value('delivery')}. Açıkça belirtilmeyen hak ve alacaklardan genel olarak vazgeçildiği anlamı çıkarılamaz.`
    case 'kira_devir': return `${dt(a.contractDate)} tarihli kira ilişkisinde ${second}, kiracılık konumunu ${dt(a.start)} itibarıyla ${d.parties[2]?.name || '[Devralan]'} tarafına devretmek ister. Kiraya veren ${first}, bu devre yazılı olarak onay verir. Hesaplaşma ve teslim: ${value('settlement')}. Devreden ve devralanın sorumlulukları bakımından kanunun emredici hükümleri saklıdır.`
    case 'kapora': return `${first}, ${second} tarafından ${value('purpose')} amacıyla yapılan ${value('amount')} TL ödemeyi aldığını beyan eder. Yöntem / referans: ${value('method')}. Mahsup ve iade koşulları: ${value('refund')}. Bu belge ödeme kaydıdır; taşınmaz mülkiyetini devretmez ve resmî satış/satış vaadi işleminin yerine geçmez.`
    case 'odeme_protokol': return `Taraflar, ${value('basis')} kaynaklı ${value('amount')} TL borç için aşağıdaki ödeme planını kabul eder:\n${value('schedule')}\nÖdeme yöntemi: ${value('method')}. Her ödeme belgelendirilerek kalan borçtan düşülür. Bu protokolde açıkça yer almayan borçlar ve haklar hakkında genel bir ibra verilmemiştir.`
    case 'kira_komisyon': return `${second}, ${first} için ${value('service')} hizmetini üstlenir. Kararlaştırılan bedel ${value('fee')} TL; vergi açıklaması ${value('tax')}; ödeme tarihi ${dt(a.due)}, yöntem ${value('method')} olarak belirlenmiştir. Ücrete hak kazanılması ve toplam bedel, Taşınmaz Ticareti Hakkında Yönetmelik sınırlarına tabidir; aynı işlem için mükerrer hizmet bedeli alınmaz.`
    default: return `1. HİZMETİN KONUSU\n${first} ile ${second}, aşağıdaki taşınmaz ve hizmet kapsamında anlaşmıştır: ${value('scope')}.\n\n2. SÜRE\nBaşlangıç: ${dt(a.start)}. Bitiş: ${dt(a.end)}. Sona erme / fesih koşulları: ${value('termination')}.\n\n3. BEDEL\nHizmet bedeli, vergiler ve paylaşım: ${value('fee')}. Ücrete hak kazanılması ve toplam hizmet bedeli ilgili mevzuatın sınırlarına tabidir.\n\n4. HAK VE YÜKÜMLÜLÜKLER\nHizmet veren, kapsam dahilinde özenle çalışır ve gelişmeleri iş sahibine bildirir. İş sahibi taşınmaz ve yetkisine ilişkin doğru bilgi sağlar. Bu belge, ayrıca resmî vekâlet gereken işlemler için vekâletname yerine geçmez.\n\n5. ÖZEL KOŞULLAR\n${id === 'satici_yetki' ? `Yetki kapsamı: ${value('exclusivity')}.` : id === 'hizmet_ortakligi' ? `İş ve ücret paylaşımı: ${value('sharing')}. İkinci işletme yetki belgesi: ${value('secondLicence')}.` : id === 'alici_yetki' ? `Alıcı talebi: ${value('request')}.` : id === 'is_takip' ? `Takip edilecek işlemler: ${value('institutions')}.` : 'İlan, teklif ve gösterim işlemleri yazılı yetki kapsamıyla sınırlıdır.'}\n\n6. İMZA\nTaraflar metni ve bilgileri inceleyerek imzalar; birer nüsha kendilerine verilir.`
  }
}
export function documentSections(d: DocumentDraft) {
  const t = getDocumentTemplate(d.templateId)!
  return [
    { title: 'TARİH VE TARAFLAR', paragraphs: [`Düzenleme tarihi: ${d.date.split('-').reverse().join('/')}`, ...d.parties.flatMap((p, i) => p.name ? [`${t.parties[i]}: ${p.name}\nT.C. / Vergi No: ${p.tc}\nAdres / iletişim: ${p.address}`] : [])] },
    { title: 'TAŞINMAZ / İŞLEM BİLGİLERİ', paragraphs: [d.property] },
    { title: 'KARARLAŞTIRILAN BİLGİLER', paragraphs: t.fields.filter(f => d.answers[f.key]).map(f => `${f.label}: ${f.type === 'date' ? d.answers[f.key].split('-').reverse().join('/') : d.answers[f.key]}`) },
    { title: 'METİN VE KOŞULLAR', paragraphs: [...documentBody(d).split('\n\n'), ...(documentNotice(d.templateId) ? [documentNotice(d.templateId)] : [])] },
  ]
}
