import type PDFKit from 'pdfkit'
import type { SpkValuationReportData } from './spk-valuation-report'
import { SPK_EXPERT_OPINIONS } from './spk-valuation-report'
import { ensurePdfkitAfmAssets } from './pdfkit-afm'
import { parseEmsalPhotoCaption } from './emsal-document'
import { formatTrDate } from './tr-date'
import { registerPdfFonts, resolveFontPaths } from './spk-pdf-fonts'
import { prepareImageForPdf, getImageDimensions } from './spk-pdf-images'
import {
  beginPage,
  CONTENT_TOP,
  drawAttachmentImagePage,
  drawBulletList,
  drawCoverPage,
  drawDataTable,
  drawKeyValueTable,
  drawPageHeaders,
  drawPageFooters,
  drawParagraph,
  drawPhotoPages,
  drawQuadGridTable,
  drawSectionBar,
  drawExpertCredentialsPage,
  drawSignatureStampSection,
  drawSubTitle,
  ensureSection,
  estimateDataTableHeight,
  FOOTER_HEIGHT,
  MARGIN_L,
  MARGIN_R,
  type PreparedPhoto,
} from './spk-pdf-tables'

export type PdfAttachmentInput = {
  documentType: string
  originalFileName: string
  caption: string | null
  filePath: string
  mimeType: string
  sortOrder: number
  fileData?: Buffer | Uint8Array | null
}

type PreparedAttachment = PdfAttachmentInput & {
  image: Buffer | null
  imageWidth: number
  imageHeight: number
}

const DOC_TYPE_LABELS: Record<string, string> = {
  COVER_PHOTO: 'Kapak Fotoğrafı',
  FLOOR_PLAN: 'Kat Planı',
  PHOTO: 'Fotoğraf',
  SIGNATURE_STAMP: 'İmza ve Kaşe',
  TAKBIS: 'TAKBİS',
  IMAR: 'İmar Durum Belgesi',
  TAPU: 'Tapu Belgesi',
  SATELLITE: 'Uydu Görüntüsü',
  OTHER: 'Resmi Belge',
  EXPERT_CREDENTIAL_SUPERVISOR: 'SPK Uzman Belgeleri',
  EXPERT_CREDENTIAL_VALUER: 'Uzman Diploma / Oda Kaydı',
}

const LEGAL_SECTIONS: { title: string; items: string[] }[] = [
  {
    title: 'UYGUNLUK BEYANI',
    items: [
      'Raporda sunulan bulgular, değerleme uzmanının sahip olduğu bilgiler çerçevesinde doğrudur.',
      'Raporda belirtilen analizler ve sonuçlar, sadece belirtilen varsayımlar ve koşullarla sınırlıdır.',
      'Değerleme uzmanının, değerleme konusunu oluşturan mülkle herhangi bir ilgisi yoktur ve gelecekte ilgisi olmayacaktır.',
      'Değerleme uzmanının, değerleme konusu gayrimenkul veya ilgili taraflar hakkında hiçbir önyargısı bulunmamaktadır.',
      'Değerleme raporunun ücreti; raporun herhangi bir bölümüne, analiz fikir ve sonuçlara bağlı değildir.',
      'Değerleme uzmanı, değerlemeyi ahlaki kural ve performans standartlarına göre gerçekleştirmiştir.',
      'Değerleme uzmanı, yeterli mesleki eğitim şartlarına ve tecrübesine haizdir.',
      'Rapordaki analiz, kanaatler ve sonuç değerleri Uluslararası Değerleme Standartları (UDES) kriterlerine uygun olarak hazırlanmıştır.',
    ],
  },
  {
    title: 'VARSAYIMLAR',
    items: [
      'Raporda belirtilen değer bu raporun hazırlandığı tarihteki değeridir. Değerleme uzmanı bu değere etki edecek ve bu tarihten sonra oluşacak ekonomik ve/veya fiziki değişikliklerden dolayı sorumlu değildir.',
      'Bu rapordaki hiçbir yorum hukuki konuları, özel araştırma ve uzmanlık gerektiren konuları ve değerleme uzmanının bilgisinin ötesinde olacak konuları açıklamak niyetiyle yapılmamıştır.',
      'Mülk ile ilgili hiçbir bilgide değişiklik yapılmamıştır. Mülkiyet ve resmi tanımlar ile ilgili bilgilerin alındığı makamlar genel olarak güvenilir kabul edilirler.',
      'Kullanılan fotoğraf, harita, şekil ve çizimler yalnızca görsel amaçlıdır; başka hiçbir amaçla güvenilir referans olarak kullanılamaz.',
      'Değerleme raporuna dâhil edilen geleceğe yönelik tahmin ve projeksiyonlar güncel piyasa şartlarına dayalıdır; rapor tarihinden sonra meydana gelebilecek ekonomik değişikliklerden sorumluluk alınmaz.',
    ],
  },
  {
    title: 'KISITLAMALAR VE KABULLER',
    items: [
      'Bu değerleme raporu Sermaye Piyasası Kurulu düzenlemeleri kapsamında hazırlanmamıştır ve SPK düzenlemeleri kapsamında kullanılamaz.',
      'Bu değerleme raporu teminat amaçlı işlemlerde kullanılmak üzere hazırlanmamıştır.',
      'Bu değerleme raporu, talep eden kişi/kurum dışında başka bir kurum ya da kişi tarafından kullanılamaz.',
      'Aksi belirtilmedikçe, belirtilen piyasa değerlerine KDV (Katma Değer Vergisi) dahil değildir.',
      'Değerlemede ±%10 yanılma payı mevcuttur.',
    ],
  },
]

function fmt(n: number | null | undefined, digits = 2): string {
  if (n == null || Number.isNaN(n)) return '—'
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
}

function opinionLabel(value: string): string {
  return SPK_EXPERT_OPINIONS.find((o) => o.value === value)?.label ?? (value || '—')
}

function yesNo(v: boolean | null | undefined): string {
  if (v === true) return 'Evet'
  if (v === false) return 'Hayır'
  return '—'
}

function drawLegalPages(doc: PDFKit.PDFDocument, purposeText: string, reportDate: string) {
  // Kapak sonrası temiz sayfa — kapak tablosu artık bölünmez
  beginPage(doc)
  for (const section of LEGAL_SECTIONS) {
    ensureSection(doc, 48)
    drawSubTitle(doc, section.title)
    drawBulletList(doc, section.items)
  }
  ensureSection(doc, 40)
  drawSubTitle(doc, 'AMAÇ')
  drawParagraph(doc, purposeText)
  drawSubTitle(doc, 'GENEL KOŞULLAR')
  drawParagraph(
    doc,
    `Bu raporda belirtilen görüşler ${reportDate} tarihi itibariyle görüşlerimizi içermektedir. ${reportDate} tarihinden sonra meydana gelebilecek ekonomik veya fiziksel faktörlerin bu raporda belirtilen fikir ve sonuçları etkilemesinden ötürü sorumluluk taşınmaz.`
  )
}

async function prepareAttachments(attachments: PdfAttachmentInput[]): Promise<PreparedAttachment[]> {
  const sorted = [...attachments].sort((a, b) => a.sortOrder - b.sortOrder || a.originalFileName.localeCompare(b.originalFileName))
  const concurrency = 3
  const results: PreparedAttachment[] = new Array(sorted.length)
  let index = 0
  async function worker() {
    while (index < sorted.length) {
      const i = index++
      const a = sorted[i]
      const image = await prepareImageForPdf(a.filePath, a.mimeType, a.documentType, a.fileData)
      const dims = image ? await getImageDimensions(image) : { width: 1100, height: 800 }
      results[i] = {
        ...a,
        image,
        imageWidth: dims.width,
        imageHeight: dims.height,
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, sorted.length) }, () => worker()))
  return results
}

export async function generateSpkValuationPdf(
  data: SpkValuationReportData,
  meta: {
    propertyTitle: string
    reportNo?: string | null
    reportDate?: string | null
    attachments?: PdfAttachmentInput[]
  }
): Promise<Buffer> {
  await ensurePdfkitAfmAssets()
  const PDFDocument = (await import('pdfkit')).default
  const fonts = resolveFontPaths()
  const prepared = await prepareAttachments(meta.attachments ?? [])
  const coverPhoto = prepared.find((a) => a.documentType === 'COVER_PHOTO' && a.image)
  const satelliteImages = prepared.filter((a) => a.documentType === 'SATELLITE' && a.image)
  const photos: PreparedPhoto[] = []
  for (const a of prepared.filter((x) => x.documentType === 'PHOTO' && x.image)) {
    photos.push({
      image: a.image!,
      caption: a.caption,
      originalFileName: a.originalFileName,
      width: a.imageWidth,
      height: a.imageHeight,
    })
  }
  const signatureStamps = prepared.filter((a) => a.documentType === 'SIGNATURE_STAMP' && a.image).map((a) => a.image!)
  const floorPlans = prepared.filter((a) => a.documentType === 'FLOOR_PLAN' && a.image)
  const officialDocs = prepared.filter((a) => ['TAKBIS', 'IMAR', 'TAPU', 'OTHER'].includes(a.documentType) && a.image)
  const emsalPhotos: PreparedPhoto[] = []
  for (const a of prepared.filter((x) => x.documentType === 'EMSAL_PHOTO' && x.image)) {
    const { emsalIndex, userCaption } = parseEmsalPhotoCaption(a.caption)
    const label = `Emsal ${(emsalIndex ?? 0) + 1}${userCaption ? ` — ${userCaption}` : ''}`
    emsalPhotos.push({
      image: a.image!,
      caption: label,
      originalFileName: a.originalFileName,
      width: a.imageWidth,
      height: a.imageHeight,
    })
  }
  const inspectionSelfies: PreparedPhoto[] = prepared
    .filter((a) => a.documentType === 'INSPECTION_SELFIE' && a.image)
    .map((a, i) => ({
      image: a.image!,
      caption: a.caption || `İspat selfie ${i + 1}`,
      originalFileName: a.originalFileName,
      width: a.imageWidth,
      height: a.imageHeight,
    }))
  const expertCredentialItems = prepared
    .filter((a) => ['EXPERT_CREDENTIAL_SUPERVISOR', 'EXPERT_CREDENTIAL_VALUER'].includes(a.documentType) && a.image)
    .map((a) => ({
      image: a.image!,
      width: a.imageWidth,
      height: a.imageHeight,
      label:
        a.documentType === 'EXPERT_CREDENTIAL_SUPERVISOR'
          ? 'SPK Lisanslı Uzman — Murat Aytemir'
          : 'Gayrimenkul Değerleme Uzmanı — Halil Aytemir',
    }))

  const reportDate = meta.reportDate || data.summary.reportDate || '—'
  const purposeText =
    data.summary.subjectDescription ||
    `${data.summary.address.city} İli, ${data.summary.address.district} İlçesi, ${data.summary.address.neighborhood} Mahallesi konumundaki gayrimenkulün Piyasa Değeri'nin belirlenmesidir.`

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: CONTENT_TOP, bottom: FOOTER_HEIGHT, left: MARGIN_L, right: MARGIN_R },
      bufferPages: true,
      autoFirstPage: true,
      font: fonts.regular,
    })
    const chunks: Buffer[] = []
    doc.on('data', (c) => chunks.push(c as Buffer))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    registerPdfFonts(doc, fonts)
    doc.x = MARGIN_L
    doc.y = CONTENT_TOP

    // Kapak
    drawCoverPage(
      doc,
      {
        propertyTitle: data.property.title || meta.propertyTitle,
        propertyNatureLabel: data.cover.propertyNatureLabel,
        locationLabel: data.cover.locationLabel,
        summary: data.summary,
      },
      { propertyTitle: meta.propertyTitle, reportNo: meta.reportNo, reportDate, tapuOwnerName: data.tapu.ownerName },
      coverPhoto?.image ?? null
    )

    // Yasal metinler
    drawLegalPages(doc, purposeText, reportDate)

    // 1. Özet
    ensureSection(doc, 200)
    drawSectionBar(doc, '1. ÖZET BİLGİLER')
    drawKeyValueTable(doc, [
      { label: 'DEĞERLEMEYİ TALEP EDEN', value: data.summary.requestedBy },
      { label: 'MÜŞTERİ ADI', value: data.summary.customerName },
      { label: 'DEĞERLEME KONUSU', value: data.summary.subjectDescription || meta.propertyTitle },
      { label: 'TALEP TARİHİ', value: formatTrDate(data.summary.requestDate) },
      { label: 'RAPOR TARİHİ', value: formatTrDate(reportDate) },
      { label: 'GAYRİMENKULÜN AÇIK ADRESİ', value: data.summary.address.full },
      { label: 'İL / İLÇE', value: `${data.summary.address.city} / ${data.summary.address.district}` },
      { label: 'MAHALLE / KÖY', value: data.summary.address.neighborhood },
      { label: 'TAPUDAKİ NİTELİK', value: data.summary.tapuNature },
      { label: 'MAHALLİNDEKİ NİTELİK', value: data.summary.fieldNature },
    ])
    if (data.summary.tcmbUsdRate) {
      drawParagraph(
        doc,
        `(TCMB ${data.summary.tcmbUsdRateDate || reportDate} tarihli USD/TL efektif alış kuru: ${fmt(data.summary.tcmbUsdRate, 4)} TL)`
      )
    }
    drawSubTitle(doc, 'TAKDİR EDİLEN DEĞER', estimateDataTableHeight(
      doc,
      ['Durum', 'Birim Fiyat', 'Alan', 'Toplam Değer'],
      [
        [
          'Mevcut Durum',
          `${fmt(data.summary.marketValue.unitPrice)} ${data.summary.marketValue.unit}`,
          data.summary.marketValue.areaSqm != null ? `${fmt(data.summary.marketValue.areaSqm, 2)} m²` : '—',
          `${fmt(data.summary.marketValue.total)} TL`,
        ],
        [
          'Acil Satış',
          `${fmt(data.summary.urgentSaleValue.unitPrice)} ${data.summary.urgentSaleValue.unit}`,
          data.summary.urgentSaleValue.areaSqm != null ? `${fmt(data.summary.urgentSaleValue.areaSqm, 2)} m²` : '—',
          `${fmt(data.summary.urgentSaleValue.total)} TL`,
        ],
      ],
      [70, 120, 80, 120]
    ))
    drawDataTable(
      doc,
      ['Durum', 'Birim Fiyat', 'Alan', 'Toplam Değer'],
      [
        [
          'Mevcut Durum',
          `${fmt(data.summary.marketValue.unitPrice)} ${data.summary.marketValue.unit}`,
          data.summary.marketValue.areaSqm != null ? `${fmt(data.summary.marketValue.areaSqm, 2)} m²` : '—',
          `${fmt(data.summary.marketValue.total)} TL`,
        ],
        [
          'Acil Satış',
          `${fmt(data.summary.urgentSaleValue.unitPrice)} ${data.summary.urgentSaleValue.unit}`,
          data.summary.urgentSaleValue.areaSqm != null ? `${fmt(data.summary.urgentSaleValue.areaSqm, 2)} m²` : '—',
          `${fmt(data.summary.urgentSaleValue.total)} TL`,
        ],
      ],
      [70, 120, 80, 120]
    )
    if (data.summary.marketValue.totalWritten) {
      drawKeyValueTable(doc, [{ label: 'YAZIYLA (MEVCUT)', value: data.summary.marketValue.totalWritten }])
    }
    if (data.summary.urgentSaleValue.totalWritten) {
      drawKeyValueTable(doc, [{ label: 'YAZIYLA (ACİL SATIŞ)', value: data.summary.urgentSaleValue.totalWritten }])
    }
    if (data.summary.municipalAppraisedValue != null || data.summary.municipalDebts?.trim()) {
      drawSubTitle(doc, 'Belediye Rayiç ve Borç Bilgileri')
      drawKeyValueTable(doc, [
        {
          label: 'BELEDİYE RAYİÇ BEDEL',
          value: data.summary.municipalAppraisedValue != null ? `${fmt(data.summary.municipalAppraisedValue)} TL` : '—',
        },
        { label: 'BELEDİYE BORÇLARI', value: data.summary.municipalDebts || '—' },
      ])
    }

    // 2. Tapu
    ensureSection(doc, 160)
    drawSectionBar(doc, '2. TAPU SİCİL KAYITLARI')
    const t = data.tapu
    drawQuadGridTable(doc, [
      { label: 'İli', value: t.city },
      { label: 'İlçesi', value: t.district },
      { label: 'Pafta No', value: t.sheetNo },
      { label: 'Ada No', value: t.blockNo },
      { label: 'Parsel No', value: t.parcelNo },
      { label: 'Mah./Köy', value: t.village },
      { label: 'Yüzölçümü', value: t.areaSqm != null ? `${fmt(t.areaSqm, 2)} m²` : '—' },
      { label: 'Mevkii', value: t.locationDescription },
      { label: 'Nitelik', value: t.nature },
      { label: 'Yevmiye No', value: t.journalNo },
      { label: 'Cilt No', value: t.volumeNo },
      { label: 'Sahife No', value: t.pageNo },
      { label: 'Malik', value: t.ownerName || t.ownerNameShare },
      { label: 'Hisse', value: t.ownerShare || '—' },
      { label: 'Tapu Türü', value: t.tapuType },
      { label: 'Adres No', value: t.addressNo },
      { label: 'Enerji Kimlik', value: t.energyCertificate },
      { label: 'Parsel Satış Yoğunluğu', value: t.parcelSalesDensity || '—' },
      { label: 'İlk Kez Satışa Konu', value: yesNo(t.firstTimeForSale) },
      { label: 'Tapu Açıklaması', value: t.tapuNotes },
    ])

    // 3. Takyidat — önceki sayfada yer varsa devam
    ensureSection(doc, 80)
    drawSectionBar(doc, '3. TAKYİDAT KAYITLARI')
    drawKeyValueTable(doc, [
      { label: 'TAKYİDAT DURUMU', value: data.takyidat.hasEncumbrance ? 'Var' : data.takyidat.hasEncumbrance === false ? 'Yok' : '—' },
      { label: 'KAYNAK', value: data.takyidat.source },
      { label: 'TAKYİDAT ALINDI MI', value: yesNo(data.takyidat.encumbranceObtained) },
    ])
    if (data.takyidat.description) {
      drawSubTitle(doc, 'Takyidat Açıklaması')
      drawParagraph(doc, data.takyidat.description)
    }

    // 4. Özellikler
    ensureSection(doc, 100)
    drawSectionBar(doc, '4. ANA GAYRİMENKULÜN ÖZELLİKLERİ')
    drawParagraph(doc, data.propertyFeatures.description)
    if (data.propertyFeatures.buildingFacade?.trim()) {
      drawKeyValueTable(doc, [{ label: 'BİNA CEPHESİ (YÖN)', value: data.propertyFeatures.buildingFacade }])
    }
    if (data.propertyFeatures.distances.length) {
      drawSubTitle(doc, 'Mesafeler')
      drawKeyValueTable(doc, data.propertyFeatures.distances.map((d) => ({ label: d.label, value: d.value })))
    }

    if (inspectionSelfies.length) {
      ensureSection(doc, 120)
      drawPhotoPages(doc, inspectionSelfies, 'YERİNDE İNCELEME İSPATI (SELFİE)')
    }

    // 5. Konum / çevre
    ensureSection(doc, 120)
    drawSectionBar(doc, '5. GAYRİMENKULÜN KONUMU, ULAŞIMI VE ÇEVRESEL ÖZELLİKLERİ')
    drawParagraph(doc, data.locationEnvironment.description)
    drawKeyValueTable(doc, [
      { label: 'AYNI CİNS BOŞ GAYRİMENKUL ORANI', value: data.locationEnvironment.readinessRate },
      { label: 'YAPILAŞMA VE YENİLEME HIZI', value: data.locationEnvironment.renewalSpeed },
      { label: 'ARZ TALEP', value: data.locationEnvironment.supplyDemand },
      { label: 'BÖLGE GENELİNDE SATIŞ HIZI', value: data.locationEnvironment.regionalSalesSpeed },
      { label: 'MÜLK DEĞERİ DEĞİŞİMİ', value: data.locationEnvironment.valueTrend },
      { label: 'GÜVENLİK / ASAYİŞ', value: data.locationEnvironment.securityIssue },
    ])

    // 6. İmar
    ensureSection(doc, 100)
    drawSectionBar(doc, '6. İMAR BİLGİLERİ')
    drawQuadGridTable(doc, [
      { label: 'İmar Lejandı', value: data.zoning.zoningLegend },
      { label: 'KAKS/EMSAL', value: data.zoning.kaksEmsal },
      { label: 'YenÇok', value: data.zoning.maxFloors },
      { label: 'Belediye Sınırları', value: yesNo(data.zoning.insideMunicipality) },
    ])
    if (data.zoning.zoningDescription) {
      drawSubTitle(doc, 'İmar Açıklaması')
      drawParagraph(doc, data.zoning.zoningDescription)
    }
    if (data.zoning.penaltyRecordNotes) {
      drawKeyValueTable(doc, [{ label: 'CEZAİ TUTANAK / ZABIT', value: data.zoning.penaltyRecordNotes }])
    }

    // 7. Faktörler
    ensureSection(doc, 80)
    drawSectionBar(doc, '7. GAYRİMENKULÜN DEĞERİNİ ETKİLEYEN FAKTÖRLER')
    drawSubTitle(doc, 'Olumlu Faktörler')
    const positive = data.factors.positive.filter(Boolean)
    if (positive.length) drawBulletList(doc, positive.map((f, i) => `${i + 1}. ${f}`))
    else drawParagraph(doc, '—')
    drawSubTitle(doc, 'Olumsuz Faktörler')
    const negative = data.factors.negative.filter(Boolean)
    if (negative.length) drawBulletList(doc, negative.map((f, i) => `${i + 1}. ${f}`))
    else drawParagraph(doc, '—')

    // 8. Emsaller
    ensureSection(doc, 120)
    drawSectionBar(doc, '8. GAYRİMENKULÜN DEĞERLEMESİNE REFERANS EMSALLER')
    if (data.comparables.rows.length) {
      drawDataTable(
        doc,
        ['No', 'Konum', 'Alan', 'Fiyat', 'Birim Fiyat', 'Kaynak', 'Not'],
        data.comparables.rows.map((e, i) => [
          String(i + 1),
          e.location || e.label || '—',
          e.areaSqm != null ? `${fmt(e.areaSqm, 2)} m²` : '—',
          e.negotiatedPrice != null ? `${fmt(e.negotiatedPrice)} TL` : e.salePrice != null ? `${fmt(e.salePrice)} TL` : '—',
          e.unitPriceTl != null ? `${fmt(e.unitPriceTl)} TL/m²` : e.unitPriceUsd != null ? `${fmt(e.unitPriceUsd)} TL/m²` : '—',
          e.sourceUrl || '—',
          e.notes || e.listingNo || '—',
        ]),
        [24, 80, 48, 62, 62, 90, 70]
      )
    }
    if (data.comparables.selectionRationale) {
      drawSubTitle(doc, 'Emsal Seçilme Nedenleri')
      drawParagraph(doc, data.comparables.selectionRationale)
    }
    if (data.comparables.optimizedUnitPriceUsd) {
      drawKeyValueTable(doc, [{ label: 'OPTİMUM BİRİM DEĞER (TL/m²)', value: fmt(data.comparables.optimizedUnitPriceUsd) }])
    }
    if (emsalPhotos.length) {
      ensureSection(doc, 120)
      drawPhotoPages(doc, emsalPhotos, '8. EMSAL FOTOĞRAFLARI')
    }

    // 9. Değerleme
    ensureSection(doc, 100)
    drawSectionBar(doc, '9. DEĞERLEME BİLGİLERİ')
    drawKeyValueTable(doc, [
      { label: 'SPK LİSANSLI UZMAN', value: data.valuation.supervisingExpertName },
      { label: 'SPK UZMAN ÜNVANI', value: data.valuation.supervisingExpertTitle },
      { label: 'SPK SİCİL', value: data.valuation.supervisingExpertSpkLicense },
      { label: 'DEĞERLEME UZMANI', value: data.valuation.expertName },
      { label: 'DEĞERLEME UZMANI KANAATİ', value: opinionLabel(data.valuation.expertOpinion) },
      { label: 'ÜNVAN', value: data.valuation.expertTitle },
      { label: 'SPL SİCİL', value: data.valuation.expertSpkLicense },
    ])
    if (data.valuation.correctionNotes) {
      drawKeyValueTable(doc, [{ label: 'DÜZELTME NOTLARI', value: data.valuation.correctionNotes }])
    }
    if (data.valuation.expertOpinionText) {
      drawSubTitle(doc, 'Uzman Görüşü')
      drawParagraph(doc, data.valuation.expertOpinionText)
    }

    // 10. Kroki / uydu
    if ((data.satellite.lat != null && data.satellite.lng != null) || satelliteImages.length) {
      ensureSection(doc, 180)
      drawSectionBar(doc, '10. KONUM KROKİSİ / UYDU GÖRÜNTÜSÜ')
      if (data.satellite.lat != null && data.satellite.lng != null) {
        drawKeyValueTable(doc, [{ label: 'KOORDİNAT', value: `${data.satellite.lat} : ${data.satellite.lng}` }])
      }
      if (data.satellite.notes) drawParagraph(doc, data.satellite.notes)
      satelliteImages.forEach((img, i) => {
        if (!img.image) return
        const subtitle = img.caption || (satelliteImages.length > 1 ? `Uydu Görüntüsü ${i + 1}` : null)
        drawAttachmentImagePage(
          doc,
          i === 0 ? '10. KONUM KROKİSİ / UYDU GÖRÜNTÜSÜ' : 'UYDU GÖRÜNTÜSÜ',
          subtitle,
          img.image,
          img.imageWidth,
          img.imageHeight,
          { showSectionBar: false }
        )
      })
    }

    // Resmi belgeler (TAKBİS, İmar, Tapu)
    const docOrder = ['TAKBIS', 'IMAR', 'TAPU', 'OTHER'] as const
    for (const type of docOrder) {
      const items = officialDocs.filter((a) => a.documentType === type)
      items.forEach((att, i) => {
        if (!att.image) return
        const base = DOC_TYPE_LABELS[att.documentType] ?? att.documentType
        const title = items.length > 1 ? `${base} (${i + 1})` : base
        drawAttachmentImagePage(
          doc,
          `RESMİ BELGELER — ${base}`,
          i === 0 ? title : att.caption || title,
          att.image,
          att.imageWidth,
          att.imageHeight,
          { showSectionBar: i === 0 }
        )
      })
    }

    // Kat planları
    if (floorPlans.length) {
      floorPlans.forEach((fp, i) => {
        if (!fp.image) return
        const sub = fp.caption || (floorPlans.length > 1 ? `Kat Planı ${i + 1}` : 'Kat Planı')
        drawAttachmentImagePage(
          doc,
          'RUHSAT / PROJE FOTOĞRAFLARI',
          sub,
          fp.image,
          fp.imageWidth,
          fp.imageHeight,
          { showSectionBar: i === 0 }
        )
      })
    }

    // Fotoğraflar — 2 sütunlu grid
    drawPhotoPages(doc, photos, '11. FOTOĞRAFLAR')

    // Görsel olmayan ekler
    const nonImageAttachments = prepared.filter((a) => !a.image)
    if (nonImageAttachments.length) {
      ensureSection(doc, 60)
      drawSectionBar(doc, 'EKLER (DOSYA LİSTESİ)')
      drawDataTable(
        doc,
        ['Sıra', 'Tür', 'Dosya Adı'],
        nonImageAttachments.map((a, i) => [
          String(i + 1),
          DOC_TYPE_LABELS[a.documentType] ?? a.documentType,
          a.originalFileName,
        ]),
        [40, 120, 280]
      )
    }

    // Uzman belgeleri — tek sayfa
    if (expertCredentialItems.length) {
      ensureSection(doc, 220)
      drawExpertCredentialsPage(doc, expertCredentialItems)
    }

    // İmza ve kaşe — yalnızca son sayfa
    drawSignatureStampSection(doc, signatureStamps)

    const skipHeaderPages: number[] = [0]
    if (signatureStamps.length) {
      const last = doc.bufferedPageRange().count - 1
      skipHeaderPages.push(last)
    }
    drawPageHeaders(doc, reportDate, skipHeaderPages, fonts)
    drawPageFooters(doc, fonts)
    doc.end()
  })
}
