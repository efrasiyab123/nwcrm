import type { InspectionItemStatus, InspectionAlertType, InspectionSeverity } from '@prisma/client'

/** Risk: MINOR=2, MAJOR=6. Debt: aidat/belediye=10, ipotek=20, haciz/aile şerhi=30. Cap 100. */
const MINOR_POINTS = 2
const MAJOR_POINTS = 6
const DEBT_AIDAT_BELEDIYE = 10
const DEBT_IPOTEK = 20
const DEBT_HACIZ_AILE = 30

export function riskLevelFromScore(score: number): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  if (score <= 14) return 'LOW'
  if (score <= 39) return 'MEDIUM'
  if (score <= 69) return 'HIGH'
  return 'CRITICAL'
}

export function calculateRiskScore(params: {
  minorCount: number
  majorCount: number
  debtAidatBelediye: boolean
  hasIpotek: boolean
  hasHacizOrAileSerhi: boolean
}): { score: number; level: string } {
  let score = params.minorCount * MINOR_POINTS + params.majorCount * MAJOR_POINTS
  if (params.debtAidatBelediye) score += DEBT_AIDAT_BELEDIYE
  if (params.hasIpotek) score += DEBT_IPOTEK
  if (params.hasHacizOrAileSerhi) score += DEBT_HACIZ_AILE
  score = Math.min(100, score)
  const level = riskLevelFromScore(score)
  return { score, level }
}

export function countIssuesFromCheckItems(
  items: { status: InspectionItemStatus }[]
): { minor: number; major: number } {
  let minor = 0
  let major = 0
  for (const item of items) {
    if (item.status === 'MINOR') minor++
    if (item.status === 'MAJOR') major++
  }
  return { minor, major }
}

/** Legal/debt flags from legalData JSON (Step B). */
export function getLegalFlags(legalData: Record<string, unknown> | null): {
  debtAidatBelediye: boolean
  hasIpotek: boolean
  hasHacizOrAileSerhi: boolean
} {
  if (!legalData || typeof legalData !== 'object') {
    return { debtAidatBelediye: false, hasIpotek: false, hasHacizOrAileSerhi: false }
  }
  const yes = (v: unknown) => v === true || v === 'true' || v === 'E' || v === 'Evet' || v === 'Var'
  const ipotek = yes(legalData.hasIpotek ?? legalData.ipotekVar)
  const haciz = yes(legalData.hasHaciz ?? legalData.hacizVar)
  const intifa = yes(legalData.hasIntifa ?? legalData.intifaVar)
  const aileSerhi = yes(legalData.aileKonutuSerhiVar)
  const belediyeBorcu = yes(legalData.belediyeBorcuVar)
  const aidatBorcu = yes(legalData.aidatBorcuVar)
  return {
    debtAidatBelediye: !!(belediyeBorcu || aidatBorcu),
    hasIpotek: !!ipotek,
    hasHacizOrAileSerhi: !!(haciz || intifa || aileSerhi),
  }
}

/** Create alert records for debt/lien from legalData. Returns array of { type, severity, message }. */
export function buildDebtLienAlerts(legalData: Record<string, unknown> | null): {
  type: InspectionAlertType
  severity: InspectionSeverity
  message: string
}[] {
  const alerts: { type: InspectionAlertType; severity: InspectionSeverity; message: string }[] = []
  if (!legalData || typeof legalData !== 'object') return alerts
  const yes = (v: unknown) => v === true || v === 'true' || v === 'E' || v === 'Evet' || v === 'Var'

  if (yes(legalData.hasIpotek ?? legalData.ipotekVar)) {
    alerts.push({ type: 'LIEN', severity: 'HIGH', message: 'İpotek tespit edildi. Belge yüklemesi zorunludur.' })
  }
  if (yes(legalData.hasHaciz ?? legalData.hacizVar)) {
    alerts.push({ type: 'LIEN', severity: 'HIGH', message: 'Haciz tespit edildi. Belge yüklemesi zorunludur.' })
  }
  if (yes(legalData.hasIntifa ?? legalData.intifaVar)) {
    alerts.push({ type: 'LEGAL', severity: 'HIGH', message: 'İntifa hakkı tespit edildi. Belge yüklemesi zorunludur.' })
  }
  if (yes(legalData.aileKonutuSerhiVar)) {
    alerts.push({ type: 'LEGAL', severity: 'HIGH', message: 'Aile konutu şerhi tespit edildi. Belge yüklemesi zorunludur.' })
  }
  if (yes(legalData.belediyeBorcuVar)) {
    alerts.push({ type: 'DEBT', severity: 'MED', message: 'Belediye borcu tespit edildi. Belge yüklemesi zorunludur.' })
  }
  if (yes(legalData.aidatBorcuVar)) {
    alerts.push({ type: 'DEBT', severity: 'MED', message: 'Aidat borcu tespit edildi. Belge yüklemesi zorunludur.' })
  }
  return alerts
}

/** Generate a URL-safe random slug for public report. */
export function generatePublicSlug(): string {
  const chars = 'abcdefghijkmnopqrstuvwxyz23456789'
  let s = ''
  for (let i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return s
}

/** Alıcı raporunda gösterilecek ek bölümler (kişisel/tapu detayı yok). */
export type PublicReportDetails = {
  addressVerified?: boolean | null
  tapuType?: string | null
  legal?: Record<string, string | null>
  building?: Record<string, unknown>
  systems?: Record<string, unknown>
  extras?: Record<string, unknown>
}

/** Rapor için medya öğesi (kategoriye göre gruplu). */
export type PublicReportMediaItem = { path: string; caption?: string | null }

export function buildPublicReportPayload(params: {
  propertyTitle: string
  neighborhood: string | null
  district: string | null
  city: string | null
  riskLevel: string
  riskScore: number
  totalIssuesCount: number
  hasDebtOrLien: boolean
  hasDocuments: boolean
  rooms: { roomName: string; items: { label: string; level: 'Minor' | 'Major'; description: string; photoUrls: string[] }[] }[]
  generalAssessment: string | null
  suitableForSale: boolean | null
  estimatedCostRange: string | null
  generatedAt: string
  details?: PublicReportDetails | null
  locationLat?: number | null
  locationLng?: number | null
  mediaByCategory?: Record<string, PublicReportMediaItem[]> | null
}): Record<string, unknown> {
  const out: Record<string, unknown> = {
    propertyTitle: params.propertyTitle,
    locationApprox: [params.neighborhood, params.district, params.city].filter(Boolean).join(', ') || null,
    riskLevel: params.riskLevel,
    riskScore: params.riskScore,
    totalIssuesCount: params.totalIssuesCount,
    debtOrLienDetected: params.hasDebtOrLien,
    documentsAvailable: params.hasDocuments,
    rooms: params.rooms,
    generalAssessment: params.generalAssessment,
    suitableForSale: params.suitableForSale,
    estimatedCostRange: params.estimatedCostRange,
    generatedAt: params.generatedAt,
  }
  if (params.details) out.details = params.details
  if (params.locationLat != null && params.locationLng != null) {
    out.locationLat = params.locationLat
    out.locationLng = params.locationLng
  }
  if (params.mediaByCategory && Object.keys(params.mediaByCategory).length > 0) {
    out.mediaByCategory = params.mediaByCategory
  }
  return out
}
