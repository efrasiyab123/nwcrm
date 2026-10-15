import { Prisma } from '@prisma/client'
import { prisma } from './db'
import { allRecords, permits, type currentAccess } from './access-control'
import { withCustomerOffice } from './office-scope'
import { applyCustomerSearch } from './customer-search-where'
import { propertyMatches, requestAllowsProperty } from './crm-assistant-property-search'
import { type AssistantIntent, AssistantInputError } from './crm-assistant-rules'
import { isActiveTalep, scoreTalepWithProperty } from './smart-match/scoring'
import type { TalepLike } from './smart-match/types'

type Actor = NonNullable<Awaited<ReturnType<typeof currentAccess>>>
export const customerScope = (actor: Actor): Prisma.CustomerWhereInput => withCustomerOffice(actor, allRecords(actor.role) ? {} : { advisorId: actor.id })
export const propertyScope = (actor: Actor): Prisma.PropertyWhereInput => ({ deletedAt: null, ...(!allRecords(actor.role) ? { OR: [{ portfolioAdvisorId: actor.id }, { uploadedById: actor.id }] } : {}) })
export async function oneCustomer(actor: Actor, query: string) {
  if (!query.trim()) throw new AssistantInputError('Hangi müşteri? Adını veya telefonunu belirtin.')
  const where = await applyCustomerSearch(prisma, customerScope(actor), query)
  const rows = await prisma.customer.findMany({ where, take: 2 })
  if (rows.length !== 1) throw new AssistantInputError(rows.length ? 'Birden fazla müşteri eşleşti. Tam adını veya telefonunu belirtin.' : 'Erişebildiğiniz müşteri kayıtlarında eşleşme bulunamadı.')
  return rows[0]
}
const propertyFields = { mainimage: true, id: true, title: true, type: true, propertyType: true, status: true, city: true, district: true, neighborhood: true, address: true, description: true, price: true, currency: true, bedrooms: true, bathrooms: true, rooms: true, sqftGross: true, latitude: true, longitude: true } as const
const priceLabel = (p: { price: number | null; currency: string }) => p.price == null ? 'Fiyat belirtilmemiş' : `${p.price.toLocaleString('tr-TR')} ${p.currency}`
const propertyLabel = (p: { title: string; city: string | null; district: string | null; price: number | null; currency: string; rooms: string | null; sqftGross: number | null }) => `${p.title} — ${[p.city, p.district, p.rooms, p.sqftGross ? `${p.sqftGross} m²` : ''].filter(Boolean).join(', ')} — ${priceLabel(p)}`

export async function readAssistantData(actor: Actor, intent: AssistantIntent) {
  if (intent.action === 'customer_details') {
    const c = await oneCustomer(actor, intent.customerQuery || intent.query)
    return { message: `${c.adSoyad}\nTelefon: ${c.telefon}\nE-posta: ${c.email || 'Belirtilmemiş'}\nDurum: ${c.durum || 'Belirtilmemiş'}\nNot: ${c.ozelNot || 'Yok'}\nTalepler: ${JSON.stringify(c.talepler || [])}`, links: [{ label: 'Müşteri kaydı', href: `/customers/details?id=${encodeURIComponent(c.id)}` }] }
  }
  if (['search_properties', 'match_properties'].includes(intent.action)) {
    if (!permits(actor, 'ilan.goruntule')) throw new AssistantInputError('İlan görüntüleme yetkiniz yok.', 403)
    const customer = intent.action === 'match_properties' ? await oneCustomer(actor, intent.customerQuery || intent.query) : null
    const requests = customer && Array.isArray(customer.talepler) ? (customer.talepler as TalepLike[]).filter(t => t && typeof t === 'object' && isActiveTalep(t)) : []
    if (customer && !requests.length) return { message: `${customer.adSoyad} için aktif talep kayıtlı değil. Önce aradığı şehir ve gayrimenkul özelliklerini talep olarak ekleyelim.` }
    const matches: { row: Prisma.PropertyGetPayload<{ select: typeof propertyFields }>; score: number }[] = []
    let cursor: string | undefined
    let count = 0
    do {
      const rows = await prisma.property.findMany({ where: { AND: [propertyScope(actor), { status: { in: ['Active', 'Aktif'] } }] }, select: propertyFields, orderBy: { id: 'asc' }, take: 500, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) })
      for (const row of rows) {
        const score = customer ? Math.max(...requests.map(t => requestAllowsProperty(t, row) ? scoreTalepWithProperty(t, row).score : 0)) : 100
        if (customer ? score < 50 : !propertyMatches(row, intent.query)) continue
        if (intent.price) {
          const max = Number(intent.price)
          if (!Number.isFinite(max) || max <= 0 || !intent.currency) throw new AssistantInputError('Fiyat filtresi için tutarı ve para birimini belirtin.')
          if (row.currency !== intent.currency || row.price == null || row.price > max) continue
        }
        count++
        matches.push({ row, score }); matches.sort((a, b) => b.score - a.score); if (matches.length > 20) matches.pop()
      }
      cursor = rows.length === 500 ? rows.at(-1)!.id : undefined
    } while (cursor)
    return count ? { cards: matches.map(({row,score}) => ({title: row.title, href: '/property/details/' + encodeURIComponent(row.id), image: row.mainimage, summary: propertyLabel(row), score: customer ? Math.round(score) : undefined})), message: `${customer ? `${customer.adSoyad} için talep eşleşmesi olan` : 'Aramaya uyan'} ${count} aktif ilan bulundu${count > 20 ? '; ilk 20 ilan gösteriliyor' : ''}.${customer ? ' Eşleşme puanı bir öneridir; detayları kontrol edin.' : ''}`, links: matches.map(({ row, score }) => ({ label: `${propertyLabel(row)}${customer ? ` — %${Math.round(score)} eşleşme` : ''}`, href: `/property/details/${encodeURIComponent(row.id)}` })), ...(count === 1 && matches[0].row.description ? { message: `${propertyLabel(matches[0].row)}\n\n${matches[0].row.description.slice(0, 2500)}` } : {}) } : { message: 'Erişebildiğiniz aktif ilanlarda bu ölçütlere uyan kayıt bulunamadı.' }
  }
  if (intent.action === 'read_tapu') {
    if (!permits(actor, 'tapu.transactions.goruntule')) throw new AssistantInputError('Tapu işlemlerini görüntüleme yetkiniz yok.', 403)
    const q = intent.customerQuery || intent.query
    const where: Prisma.TapuTransactionWhereInput = { AND: [
      { property: propertyScope(actor) },
      ...(q ? [{ OR: [{ property: { title: { contains: q, mode: 'insensitive' as const } } }, { musteriCustomer: { adSoyad: { contains: q, mode: 'insensitive' as const } } }, { malikCustomer: { adSoyad: { contains: q, mode: 'insensitive' as const } } }, { tapuIl: { contains: q, mode: 'insensitive' as const } }] }] : []),
    ] }
    const [count, rows] = await Promise.all([prisma.tapuTransaction.count({ where }), prisma.tapuTransaction.findMany({ where, take: 20, orderBy: { updatedAt: 'desc' }, select: { id: true, status: true, notes: true, randevuTarihi: true, tapuMudurluk: true, property: { select: { title: true } } } })])
    const stages: Record<string, string> = { DRAFT: 'Taslak', DOCS_PENDING: 'Evrak bekleniyor', APPOINTMENT_SET: 'Randevu alındı', UNDER_REVIEW: 'İncelemede', READY_FOR_TRANSFER: 'Devre hazır', TRANSFER_COMPLETED: 'Devir tamamlandı', CANCELLED: 'İptal edildi' }
    return { message: count ? `${count} tapu işlemi bulundu${count > 20 ? '; son güncellenen 20 işlem' : ''}:\n\n${rows.map(r => `${r.property.title}: ${stages[r.status] || r.status}${r.randevuTarihi ? `\nRandevu: ${r.randevuTarihi.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}` : ''}${r.tapuMudurluk ? `\nMüdürlük: ${r.tapuMudurluk}` : ''}${r.notes ? `\nKayıt notu: ${r.notes}` : ''}`).join('\n\n')}` : 'Erişebildiğiniz tapu alış/satış işlemlerinde eşleşme bulunamadı.', links: [{ label: 'Tapu alış / satış takibi', href: '/panel/tapu/alis-satis' }] }
  }
  return null
}
