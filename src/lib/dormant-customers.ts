// "Dormant" customers: an active request, but nobody has been in touch for a while.
// Contact = the latest of notes, meetings, shared selections, offered properties,
// showing certificates and reminders created for the customer.

export const DORMANT_DAYS = [15, 30, 60, 90] as const

type Dated = { at: number; what: string }

export function lastContact(sources: {
  createdAt: Date
  timeline: unknown
  meetings: Date[]
  selections: Date[]
  offers: Date[]
  showings: Date[]
  reminders: string[]
}): Dated {
  const all: Dated[] = [{ at: sources.createdAt.getTime(), what: 'Kayıt açıldı' }]
  if (Array.isArray(sources.timeline))
    for (const e of sources.timeline as Array<{ createdAt?: unknown; text?: unknown }>)
      if (typeof e?.createdAt === 'number') all.push({ at: e.createdAt, what: typeof e.text === 'string' ? e.text.replace(/ — [^—]+$/, '').slice(0, 80) : 'Not' })
  for (const d of sources.meetings) all.push({ at: d.getTime(), what: 'Görüşme' })
  for (const d of sources.selections) all.push({ at: d.getTime(), what: 'Seçki gönderildi' })
  for (const d of sources.offers) all.push({ at: d.getTime(), what: 'Mülk sunuldu' })
  for (const d of sources.showings) all.push({ at: d.getTime(), what: 'Yer gösterildi' })
  for (const iso of sources.reminders) {
    const at = Date.parse(iso)
    if (Number.isFinite(at)) all.push({ at, what: 'Hatırlatma kuruldu' })
  }
  return all.reduce((a, b) => (b.at > a.at ? b : a))
}

export const hasActiveRequest = (talepler: unknown) =>
  Array.isArray(talepler) && talepler.some((t) => t && typeof t === 'object' && String((t as { durum?: string }).durum || 'Aktif') !== 'Pasif')

export const daysSince = (at: number, now = Date.now()) => Math.floor((now - at) / 86400000)
