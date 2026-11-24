import { NextRequest } from 'next/server'
import { currentAccess } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { missingPermitDocs } from '@/lib/building-permit'

export async function permitActor(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return null
  return { id: actor.id, name: [actor.firstName, actor.lastName].filter(Boolean).join(' ') || actor.email }
}
type Actor = Awaited<ReturnType<typeof permitActor>>

export function serializeBuildingProject<T extends { constructionArea: unknown }>(p: T) {
  return { ...p, constructionArea: p.constructionArea === null || p.constructionArea === undefined ? null : Number(p.constructionArea) }
}

export async function addBuildingEvent(data: {
  projectId: string
  eventType: 'CREATED' | 'UPDATED' | 'STATUS' | 'STAGE' | 'PROGRESS' | 'NOTE' | 'UPLOAD' | 'DOC_DELETE' | 'DOC_NOT_REQUIRED' | 'DOC_REQUIRED'
  note?: string | null
  fromStatus?: string | null
  toStatus?: string | null
  actor?: Actor
}) {
  const { actor, ...rest } = data
  await prisma.buildingProjectEvent.create({ data: { ...rest, actorId: actor?.id ?? null, actorName: actor?.name ?? null } })
  await prisma.buildingProject.update({ where: { id: data.projectId }, data: { updatedAt: new Date() } })
}

/**
 * Automatic status after documents change on the current stage:
 * all documents needed to submit are present → "Gönderime Hazır"; one goes missing again → "Belge Bekleniyor".
 * The stage's result documents (the permit itself etc.) are not needed for that.
 * Submitted, construction and cancelled files are left alone.
 */
export async function refreshReadiness(projectId: string, actor: Actor) {
  const p = await prisma.buildingProject.findUnique({
    where: { id: projectId },
    select: { stage: true, status: true, notRequiredDocs: true, documents: { select: { docType: true } } },
  })
  if (!p || p.stage === 'INSAAT' || p.stage === 'TAMAMLANDI') return
  const missing = missingPermitDocs(p.stage, p.documents.map((d) => d.docType), p.notRequiredDocs, true).length
  let next: string | null = null
  if (missing === 0 && ['HAZIRLIK', 'BEKLIYOR', 'EKSIK'].includes(p.status)) next = 'HAZIR'
  if (missing > 0 && p.status === 'HAZIR') next = 'BEKLIYOR'
  if (!next) return
  await prisma.buildingProject.update({ where: { id: projectId }, data: { status: next } })
  await addBuildingEvent({
    projectId,
    eventType: 'STATUS',
    fromStatus: p.status,
    toStatus: next,
    note: next === 'HAZIR' ? 'Otomatik: başvuru için gereken tüm belgeler tamamlandı.' : 'Otomatik: başvuru belgelerinde eksik oluştu.',
    actor,
  })
}

const text = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s : null
}
const int = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 ? n : null
}
const decimal = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return null
  const raw = String(v).trim()
  // Turkish input: "4.250,5" / "4250,5" (comma decimal) and "2.800" / "12.500" (dot thousands).
  // A single dot followed by 1–2 digits ("4250.5") is a plain decimal.
  const turkish = raw.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(raw)
  const n = Number(turkish ? raw.replace(/\./g, '').replace(',', '.') : raw)
  return Number.isFinite(n) && n >= 0 ? n : null
}
export const parseDate = (v: unknown) => {
  if (typeof v !== 'string' || !v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

/** General-info fields of the add/edit form, shared by create (POST) and edit (PATCH). */
export function buildingProjectFields(body: Record<string, unknown>) {
  return {
    name: text(body.name) ?? '',
    city: text(body.city),
    district: text(body.district),
    neighborhood: text(body.neighborhood),
    block: text(body.block),
    parcel: text(body.parcel),
    address: text(body.address),
    municipality: text(body.municipality),
    ownerName: text(body.ownerName),
    contractorName: text(body.contractorName),
    inspectionFirm: text(body.inspectionFirm),
    buildingClass: text(body.buildingClass),
    floorCount: int(body.floorCount),
    unitCount: int(body.unitCount),
    constructionArea: decimal(body.constructionArea),
    permitNo: text(body.permitNo),
    applicationDate: parseDate(body.applicationDate),
    permitDate: parseDate(body.permitDate),
    easementDate: parseDate(body.easementDate),
    constructionStartDate: parseDate(body.constructionStartDate),
    constructionEndDate: parseDate(body.constructionEndDate),
    occupancyPermitNo: text(body.occupancyPermitNo),
    occupancyPermitDate: parseDate(body.occupancyPermitDate),
    condominiumDate: parseDate(body.condominiumDate),
    note: text(body.note),
  }
}

/** Media key bound into the encryption, so one document's bytes cannot be served as another's. */
export const permitDocMediaKey = (docId: string) => `doc_bp_${docId}`
