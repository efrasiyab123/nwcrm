import type { Prisma, PrismaClient } from '@prisma/client'
import { createCustomerSearch, normalizeCustomerSearch, type SearchableCustomer } from './customer-search'

const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''
export function activeDemands(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return []
  return value.filter((r): r is Record<string, unknown> => !!r && typeof r === 'object' && !Array.isArray(r)
    && (!text(r.durum) || normalizeCustomerSearch(text(r.durum)) === 'aktif')
    && ['kategori', 'sehir', 'ilce', 'mahalle', 'aciklama', 'ozelKriterler'].some(key => text(r[key])))
}

/** Detect aggregation before the language model can turn it into a name search. */
export function demandReportQuery(message: string): string | null {
  const clean = normalizeCustomerSearch(message)
  if (!/\b(en cok|dagilim|dagilimi|istatistik|istatistigi|kac kisi|kac musteri)\b/.test(clean)
    || !/\b(tale[pb]\w*|arayan\w*|ariyan\w*|ariyor\w*|isteyen\w*)\b/.test(clean)) return null
  // Retain property, transaction and location constraints; remove only reporting language.
  return clean.replace(/\b(en cok|kac kisi|kac musteri)\b/g, ' ')
    .replace(/\b(hangi|bolge\w*|sehir(?:de|den|lerde|lerden)?|ilce(?:de|den|lerde|lerden)?|mahalle(?:de|den|lerde|lerden)?|nereden|nerede|dagilim\w*|istatistik\w*|musteri\w*|tale[pb]\w*|ariyor\w*|arayan\w*|ariyan\w*|isteyen\w*|var|nedir|neler|goster|ver|listele|bana|lutfen)\b/g, ' ')
    .replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim()
}

export async function customerDemandReport(db: Pick<PrismaClient, 'customer'>, scope: Prisma.CustomerWhereInput, query = '') {
  let total = 0, withDemands = 0, matching = 0, located = 0
  let cursor: string | undefined
  const groups = new Map<string, { label: string; count: number }>()
  const matches = createCustomerSearch(query)
  const empty = { adSoyad: '', firmaAdi: null, telefon: '', telefon2: null, email: '', sehir: null, ilce: null, mahalle: null, etiketler: null, ozelNot: null }
  for (;;) {
    const rows = await db.customer.findMany({ where: scope, select: { id: true, talepler: true }, orderBy: { id: 'asc' }, take: 500,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) })
    for (const row of rows) {
      total++
      const requests = activeDemands(row.talepler)
      if (requests.length) withDemands++
      const selected = requests.filter(r => matches({ ...empty, talepler: [r] } as SearchableCustomer))
      if (selected.length) matching++
      const seen = new Set<string>()
      for (const r of selected) {
        const label = [r.sehir, r.ilce, r.mahalle || r.semtBolge].map(text).filter(Boolean).join(' / ')
        if (!label) continue
        const key = normalizeCustomerSearch(label)
        if (seen.has(key)) continue
        seen.add(key)
        const group = groups.get(key) || { label, count: 0 }
        group.count++; groups.set(key, group)
      }
      if (seen.size) located++
    }
    if (rows.length < 500) break
    cursor = rows[rows.length - 1].id
  }
  return { total, withDemands, matching, located, groups: [...groups.values()].sort((a,b) => b.count - a.count || a.label.localeCompare(b.label, 'tr')) }
}

export function formatDemandReport(report: Awaited<ReturnType<typeof customerDemandReport>>, query: string) {
  const coverage = `Erişebildiğiniz ${report.total} müşterinin ${report.withDemands} tanesinde aktif talep kayıtlı; ${report.total - report.withDemands} tanesinde aktif talep yok.`
  if (!report.matching) return `${query ? `“${query}” koşuluna uyan aktif talep bulunamadı.` : 'Bölge sıralaması için kayıtlı aktif talep bulunamadı.'}\n${coverage}\nMüşterinin oturduğu adresi, ev aradığı bölge olarak saymıyorum. Aranan bölgeyi müşteri kaydındaki Talepler bölümüne ekleyebilirsiniz.`
  return `${query ? `“${query}” için ` : ''}Kayıtlı aktif taleplere göre bölge dağılımı (ilk 10):\n${report.groups.slice(0,10).map((g,i) => `${i+1}. ${g.label}: ${g.count} müşteri`).join('\n') || 'Bölge bilgisi girilmemiş.'}\n${report.matching} müşteride eşleşen talep var; ${report.matching - report.located} müşterinin eşleşen taleplerinde bölge belirtilmemiş. Aynı müşteri aynı bölgede bir kez sayılır; farklı bölgelerde ayrı sayılabilir.\n${coverage}`
}

