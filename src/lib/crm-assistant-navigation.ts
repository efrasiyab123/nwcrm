const normalizeCommand = (text: string) => text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim()

const pages = [
  { names: ['musteri listesi', 'musteri listesini', 'musteriler', 'musterileri'], href: '/customers/list-view', label: 'Müşteri listesi', permission: 'crm.musteri.goruntule' },
  { names: ['ilan listesi', 'ilan listesini', 'ilanlar', 'ilanlari'], href: '/property/list', label: 'İlan listesi', permission: 'ilan.goruntule' },
  { names: ['takvim', 'takvimi', 'ajanda', 'ajandayi'], href: '/pages/calendar', label: 'Takvim', permission: 'yonetim.gorevler.goruntule' },
  { names: ['tapu takip', 'tapu takibi', 'tapu takibini'], href: '/panel/tapu/alis-satis', label: 'Tapu takibi', permission: 'tapu.transactions.goruntule' },
]
export function navigationCommand(message: string) {
  const clean = normalizeCommand(message).replace(/[!?.,]+$/g, '').replace(/^(?:lutfen |bana )/, '').replace(/ (?:misin|misiniz)$/, '').replace(/ (?:acar|gosterir)$/, ' ac')
  const page = pages.find(p => p.names.some(n => [n + ' ac', n + ' goster', n + ' git'].includes(clean)))
  if (page) return { page }
  const customer = clean.match(/^(.{2,100}?) (?:isimli )?musteri(?:sini|sini bulup|yi|si|nin kaydini) (?:ac|bul|goster)$/)
  if (customer && !/\b(ve|sonra|sil|kaydet|ekle|isteyen|arayan|ariyan)\b/.test(customer[1])) return { customerQuery: customer[1].replace(/ bey(?:i|in)?$/, '').trim() }
  return null
}
// Only application-owned destinations; no URLs supplied by the model are executed.
export function safeAssistantDestination(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (pages.some(p => p.href === value)) return true
  return /^\/customers\/details\?id=[A-Za-z0-9_%.-]+$/.test(value)
}
export function customerNavigation(rows: { id: string; adSoyad: string }[], count: number) {
  const links = rows.map(c => ({ label: c.adSoyad, href: `/customers/details?id=${encodeURIComponent(c.id)}` }))
  return { message: count === 1 ? `${rows[0].adSoyad} kaydını açıyorum.` : count ? `${count} müşteri bulundu. Açmak istediğiniz kişiyi seçin.` : 'Erişebildiğiniz müşterilerde eşleşme bulunamadı.', links, ...(count === 1 ? { navigateTo: links[0].href } : {}) }
}
