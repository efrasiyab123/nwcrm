export const MEETING_KINDS = { MEETING: 'Görüşme', CALL: 'Telefon görüşmesi', VISIT: 'Yer gösterimi', RECOMMENDATION: 'Mülk önerisi' } as const
export const PROPERTY_OUTCOMES = {
  INTERESTED: 'İlgileniyor',
  UNDECIDED: 'Kararsız',
  NOT_INTERESTED: 'Uygun bulmadı',
  OFFER: 'Teklif vermek istiyor',
  PURCHASED: 'Satın aldı',
} as const
export type MeetingInput = {
  customerId: string
  kind: keyof typeof MEETING_KINDS
  occurredAt: string
  notes: string
  followup?: { dueDate: string; title: string; assigneeId: string }
  properties: { propertyId: string; outcome: keyof typeof PROPERTY_OUTCOMES; notes: string }[]
}
export function validateMeeting(value: unknown): MeetingInput {
  if (!value || typeof value !== 'object') throw new Error('Görüşme bilgileri gerekli.')
  const b = value as Record<string, unknown>
  if (typeof b.customerId !== 'string' || !b.customerId.trim()) throw new Error('Müşteri seçin.')
  if (typeof b.kind !== 'string' || !Object.hasOwn(MEETING_KINDS, b.kind)) throw new Error('Geçerli bir görüşme türü seçin.')
  if (typeof b.occurredAt !== 'string' || !Number.isFinite(Date.parse(b.occurredAt))) throw new Error('Geçerli bir tarih girin.')
  if (typeof b.notes !== 'string' || !b.notes.trim() || b.notes.length > 10000) throw new Error('Görüşme özeti 1–10.000 karakter olmalı.')
  if (!Array.isArray(b.properties) || b.properties.length > 50) throw new Error('En fazla 50 mülk eklenebilir.')
  const seen = new Set<string>()
  const properties = b.properties.map((p) => {
    if (!p || typeof p.propertyId !== 'string' || !p.propertyId || seen.has(p.propertyId)) throw new Error('Mülkler geçerli ve benzersiz olmalı.')
    if (typeof p.outcome !== 'string' || !Object.hasOwn(PROPERTY_OUTCOMES, p.outcome)) throw new Error('Her mülk için bir sonuç seçin.')
    if (typeof p.notes !== 'string' || p.notes.length > 5000) throw new Error('Mülk yorumu en fazla 5.000 karakter olabilir.')
    seen.add(p.propertyId)
    return { propertyId: p.propertyId, outcome: p.outcome as keyof typeof PROPERTY_OUTCOMES, notes: p.notes.trim() }
  })
  let followup: MeetingInput['followup']
  if (b.followup != null) {
    const f = b.followup as Record<string, unknown>
    if (typeof f.dueDate !== 'string' || !Number.isFinite(Date.parse(f.dueDate)) || Date.parse(f.dueDate) < Date.parse(b.occurredAt as string) || typeof f.title !== 'string' || !f.title.trim() || f.title.length > 200 || typeof f.assigneeId !== 'string') throw new Error('Takip için geçerli tarih, başlık ve sorumlu seçin.')
    followup = { dueDate: new Date(f.dueDate).toISOString(), title: f.title.trim(), assigneeId: f.assigneeId }
  }
  return {
    ...(followup ? { followup } : {}),
    customerId: b.customerId,
    kind: b.kind as MeetingInput['kind'],
    occurredAt: new Date(b.occurredAt).toISOString(),
    notes: b.notes.trim(),
    properties,
  }
}
