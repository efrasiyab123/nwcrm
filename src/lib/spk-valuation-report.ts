/** SPK gayrimenkul değerleme raporu yapısı — örnek PDF şablonuna göre */

export const SPK_PROPERTY_NATURES = [
  'ARSA',
  'KONUT',
  'TİCARİ',
  'TURİZM',
  'SANAYİ',
  'TARIM',
  'KARMA',
] as const

export type SpkPropertyNature = (typeof SPK_PROPERTY_NATURES)[number]

export const SPK_EXPERT_OPINIONS = [
  { value: 'VERY_EASY', label: 'Satışı çok kolay' },
  { value: 'SELLABLE', label: 'Satılabilir' },
  { value: 'FEW_BUYERS', label: 'Alıcısı az' },
  { value: 'HARD', label: 'Satışı güç' },
  { value: 'UNSELLABLE', label: 'Satılamaz' },
] as const

export type SpkExpertOpinion = (typeof SPK_EXPERT_OPINIONS)[number]['value']

export type SpkMoneyValue = {
  unitPrice: number | null
  unit: string
  areaSqm: number | null
  total: number | null
  totalWritten: string
}

export type SpkComparableRow = {
  label: string
  listingNo: string
  sourceUrl: string
  location: string
  areaSqm: number | null
  zoningLabel: string
  kaks: string
  salePrice: number | null
  negotiatedPrice: number | null
  unitPriceTl: number | null
  unitPriceUsd: number | null
  constructionArea: number | null
  boundaryStatus: string
  contactPhone: string
  notes: string
}

export type SpkDistanceRow = {
  label: string
  value: string
}

/** CRM portföyünden bağımsız taşınmaz tanımı */
export type SpkStandaloneProperty = {
  title: string
  blockNo: string
  parcelNo: string
  city: string
  district: string
  neighborhood: string
  areaSqm: number | null
}

export type SpkValuationReportData = {
  cover: {
    clientTitle: string
    propertyNatureLabel: string
    locationLabel: string
  }
  /** 1. Özet Bilgiler */
  summary: {
    requestedBy: string
    customerName: string
    subjectDescription: string
    requestDate: string
    reportDate: string
    tcmbUsdRate: number | null
    tcmbUsdRateDate: string
    marketValue: SpkMoneyValue
    urgentSaleValue: SpkMoneyValue
    address: {
      full: string
      city: string
      district: string
      neighborhood: string
      postalCode: string
      avenue: string
      street: string
    }
    tapuNature: string
    fieldNature: string
    municipalAppraisedValue: number | null
    municipalDebts: string
  }
  /** 2. Tapu Sicil Kayıtları */
  tapu: {
    tapuType: string
    city: string
    district: string
    sheetNo: string
    blockNo: string
    parcelNo: string
    subDistrict: string
    village: string
    areaSqm: number | null
    locationDescription: string
    nature: string
    journalNo: string
    volumeNo: string
    pageNo: string
    addressNo: string
    energyCertificate: string
    /** @deprecated — ownerName + ownerShare kullanın */
    ownerNameShare: string
    ownerName: string
    ownerShare: string
    parcelSalesDensity: string
    tapuNotes: string
    firstTimeForSale: boolean | null
  }
  /** 3. Takyidat */
  takyidat: {
    hasEncumbrance: boolean | null
    encumbranceObtained: boolean | null
    source: string
    description: string
  }
  /** 4. Ana gayrimenkul özellikleri */
  propertyFeatures: {
    description: string
    buildingFacade: string
    distances: SpkDistanceRow[]
  }
  /** 5. Gayrimenkulun Konumu, Ulasimi ve Cevresel Ozellikleri */
  locationEnvironment: {
    description: string
    readinessRate: string
    renewalSpeed: string
    supplyDemand: string
    regionalSalesSpeed: string
    valueTrend: string
    securityIssue: string
  }
  /** 6. İmar bilgileri */
  zoning: {
    zoningLegend: string
    kaksEmsal: string
    maxFloors: string
    insideMunicipality: boolean | null
    zoningDescription: string
    penaltyRecordNotes: string
  }
  /** 7. Değeri etkileyen faktörler */
  factors: {
    positive: string[]
    negative: string[]
  }
  /** 8. Emsaller */
  comparables: {
    rows: SpkComparableRow[]
    selectionRationale: string
    calculationNotes: string
    averageUnitPriceTl: number | null
    averageUnitPriceUsd: number | null
    boundaryMinTl: number | null
    boundaryMaxTl: number | null
    optimizedUnitPriceUsd: number | null
  }
  /** 9. Değerleme bilgileri */
  valuation: {
    correctionNotes: string
    expertOpinion: SpkExpertOpinion | ''
    expertOpinionText: string
    supervisingExpertName: string
    supervisingExpertTitle: string
    supervisingExpertSpkLicense: string
    expertName: string
    expertSpkLicense: string
    expertTitle: string
  }
  satellite: {
    lat: number | null
    lng: number | null
    notes: string
  }
  property: SpkStandaloneProperty
  /** Serbest notlar / ek açıklamalar */
  internalNotes: string
}

export const REPORT_SECTIONS = [
  { id: 'cover', title: 'Kapak', short: 'Kapak' },
  { id: 'summary', title: '1. Özet Bilgiler', short: 'Özet' },
  { id: 'tapu', title: '2. Tapu Sicil Kayıtları', short: 'Tapu' },
  { id: 'takyidat', title: '3. Takyidat Kayıtları', short: 'Takyidat' },
  { id: 'propertyFeatures', title: '4. Ana Gayrimenkul Özellikleri', short: 'Özellikler' },
  { id: 'locationEnvironment', title: '5. Gayrimenkulun Konumu, Ulasimi ve Cevresel Ozellikleri', short: 'Konum/Cevre' },
  { id: 'zoning', title: '6. İmar Bilgileri', short: 'İmar' },
  { id: 'factors', title: '7. Değer Faktörleri', short: 'Faktörler' },
  { id: 'comparables', title: '8. Emsaller', short: 'Emsal' },
  { id: 'valuation', title: '9. Değerleme Bilgileri', short: 'Değer' },
  { id: 'attachments', title: 'Fotoğraf & Belgeler', short: 'Ekler' },
] as const

export type ReportSectionId = (typeof REPORT_SECTIONS)[number]['id']

export const DOCUMENT_TYPES = [
  { value: 'PDF_REPORT', label: 'Rapor PDF', accept: 'application/pdf' },
  { value: 'COVER_PHOTO', label: 'Kapak Fotoğrafı', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'FLOOR_PLAN', label: 'Kat Planı', accept: 'application/pdf,image/jpeg,image/png' },
  { value: 'PHOTO', label: 'Fotoğraf', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'EMSAL_PHOTO', label: 'Emsal Fotoğrafı', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'INSPECTION_SELFIE', label: 'İspat Kanıtı (Selfie)', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'EXPERT_CREDENTIAL_SUPERVISOR', label: 'Murat Aytemir — SPK Belgeleri', accept: 'image/jpeg,image/png,application/pdf' },
  { value: 'EXPERT_CREDENTIAL_VALUER', label: 'Halil Aytemir — Diploma / Oda Kaydı', accept: 'image/jpeg,image/png,application/pdf' },
  { value: 'SIGNATURE_STAMP', label: 'İmza ve Kaşe', accept: 'image/jpeg,image/png,image/webp' },
  { value: 'TAKBIS', label: 'TAKBİS', accept: 'application/pdf,image/jpeg,image/png' },
  { value: 'IMAR', label: 'İmar Durum Belgesi', accept: 'application/pdf,image/jpeg,image/png' },
  { value: 'TAPU', label: 'Tapu Belgesi', accept: 'application/pdf,image/jpeg,image/png' },
  { value: 'SATELLITE', label: 'Uydu Görüntüsü', accept: 'image/jpeg,image/png,application/pdf' },
  { value: 'OTHER', label: 'Diğer Belge', accept: 'application/pdf,image/jpeg,image/png' },
] as const

export type DocumentType = (typeof DOCUMENT_TYPES)[number]['value']

function emptyMoney(unit = 'TL/m²'): SpkMoneyValue {
  return { unitPrice: null, unit, areaSqm: null, total: null, totalWritten: '' }
}

export function createEmptyComparable(index: number): SpkComparableRow {
  return {
    label: `Emsal ${index}`,
    listingNo: '',
    sourceUrl: '',
    location: '',
    areaSqm: null,
    zoningLabel: '',
    kaks: '',
    salePrice: null,
    negotiatedPrice: null,
    unitPriceTl: null,
    unitPriceUsd: null,
    constructionArea: null,
    boundaryStatus: '',
    contactPhone: '',
    notes: '',
  }
}

export function createEmptyReportData(): SpkValuationReportData {
  return {
    cover: { clientTitle: '', propertyNatureLabel: 'ARSA', locationLabel: '' },
    summary: {
      requestedBy: '',
      customerName: '',
      subjectDescription: '',
      requestDate: '',
      reportDate: '',
      tcmbUsdRate: null,
      tcmbUsdRateDate: '',
      marketValue: emptyMoney(),
      urgentSaleValue: emptyMoney(),
      address: { full: '', city: '', district: '', neighborhood: '', postalCode: '', avenue: '', street: '' },
      tapuNature: '',
      fieldNature: '',
      municipalAppraisedValue: null,
      municipalDebts: '',
    },
    tapu: {
      tapuType: '',
      city: '',
      district: '',
      sheetNo: '',
      blockNo: '',
      parcelNo: '',
      subDistrict: '',
      village: '',
      areaSqm: null,
      locationDescription: '',
      nature: '',
      journalNo: '',
      volumeNo: '',
      pageNo: '',
      addressNo: '',
      energyCertificate: '',
      ownerNameShare: '',
      ownerName: '',
      ownerShare: '',
      parcelSalesDensity: '',
      tapuNotes: '',
      firstTimeForSale: null,
    },
    takyidat: { hasEncumbrance: null, encumbranceObtained: null, source: 'TAKBİS', description: '' },
    propertyFeatures: { description: '', buildingFacade: '', distances: [] },
    locationEnvironment: {
      description: '',
      readinessRate: '',
      renewalSpeed: '',
      supplyDemand: '',
      regionalSalesSpeed: '',
      valueTrend: '',
      securityIssue: '',
    },
    zoning: {
      zoningLegend: '',
      kaksEmsal: '',
      maxFloors: '',
      insideMunicipality: null,
      zoningDescription: '',
      penaltyRecordNotes: '',
    },
    factors: { positive: [''], negative: [''] },
    comparables: {
      rows: [createEmptyComparable(1)],
      selectionRationale: '',
      calculationNotes: '',
      averageUnitPriceTl: null,
      averageUnitPriceUsd: null,
      boundaryMinTl: null,
      boundaryMaxTl: null,
      optimizedUnitPriceUsd: null,
    },
    valuation: {
      correctionNotes: '',
      expertOpinion: '',
      expertOpinionText: '',
      supervisingExpertName: 'Murat Aytemir',
      supervisingExpertTitle: 'SPK Lisanslı Değerleme Uzmanı',
      supervisingExpertSpkLicense: '',
      expertName: 'Halil Aytemir',
      expertSpkLicense: '',
      expertTitle: 'Gayrimenkul Değerleme Uzmanı',
    },
    satellite: { lat: null, lng: null, notes: '' },
    property: { title: '', blockNo: '', parcelNo: '', city: '', district: '', neighborhood: '', areaSqm: null },
    internalNotes: '',
  }
}

function splitOwnerShare(combined: string): { ownerName: string; ownerShare: string } {
  if (!combined?.trim()) return { ownerName: '', ownerShare: '' }
  const slash = combined.split('/').map((s) => s.trim())
  if (slash.length >= 2) return { ownerName: slash[0], ownerShare: slash.slice(1).join(' / ') }
  return { ownerName: combined.trim(), ownerShare: '' }
}

export function mergeReportData(raw: unknown): SpkValuationReportData {
  const base = createEmptyReportData()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<SpkValuationReportData>
  return {
    cover: { ...base.cover, ...(r.cover ?? {}) },
    summary: {
      ...base.summary,
      ...(r.summary ?? {}),
      marketValue: { ...base.summary.marketValue, ...(r.summary?.marketValue ?? {}) },
      urgentSaleValue: { ...base.summary.urgentSaleValue, ...(r.summary?.urgentSaleValue ?? {}) },
      address: { ...base.summary.address, ...(r.summary?.address ?? {}) },
    },
    tapu: {
      ...base.tapu,
      ...(r.tapu ?? {}),
      ownerName:
        r.tapu?.ownerName?.trim() ||
        splitOwnerShare(r.tapu?.ownerNameShare ?? '').ownerName ||
        base.tapu.ownerName,
      ownerShare:
        r.tapu?.ownerShare?.trim() ||
        splitOwnerShare(r.tapu?.ownerNameShare ?? '').ownerShare ||
        base.tapu.ownerShare,
    },
    takyidat: { ...base.takyidat, ...(r.takyidat ?? {}) },
    propertyFeatures: {
      description: r.propertyFeatures?.description ?? base.propertyFeatures.description,
      buildingFacade: r.propertyFeatures?.buildingFacade ?? base.propertyFeatures.buildingFacade,
      distances: Array.isArray(r.propertyFeatures?.distances) ? r.propertyFeatures.distances : base.propertyFeatures.distances,
    },
    locationEnvironment: {
      ...base.locationEnvironment,
      ...(r.locationEnvironment ?? {}),
    },
    zoning: { ...base.zoning, ...(r.zoning ?? {}) },
    factors: {
      positive: Array.isArray(r.factors?.positive) && r.factors.positive.length ? r.factors.positive : base.factors.positive,
      negative: Array.isArray(r.factors?.negative) && r.factors.negative.length ? r.factors.negative : base.factors.negative,
    },
    comparables: {
      ...base.comparables,
      ...(r.comparables ?? {}),
      rows: Array.isArray(r.comparables?.rows) && r.comparables.rows.length ? r.comparables.rows : base.comparables.rows,
    },
    valuation: { ...base.valuation, ...(r.valuation ?? {}) },
    satellite: { ...base.satellite, ...(r.satellite ?? {}) },
    property: { ...base.property, ...(r.property ?? {}) },
    internalNotes: r.internalNotes ?? base.internalNotes,
  }
}

export function calcReportCompletion(data: SpkValuationReportData): number {
  const checks: boolean[] = [
    !!data.summary.customerName.trim(),
    !!data.property.title.trim(),
    !!data.summary.requestDate,
    !!data.summary.reportDate,
    !!data.tapu.blockNo.trim() || !!data.tapu.parcelNo.trim(),
    !!data.propertyFeatures.description.trim(),
    !!data.zoning.zoningDescription.trim(),
    data.factors.positive.some((x) => x.trim()),
    data.comparables.rows.some((x) => x.location.trim() || x.negotiatedPrice),
    !!data.valuation.expertName.trim(),
    data.summary.marketValue.unitPrice != null,
  ]
  const done = checks.filter(Boolean).length
  return Math.round((done / checks.length) * 100)
}
