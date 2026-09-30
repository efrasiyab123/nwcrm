/** Deterministic Turkish customer/request search. No customer data leaves the CRM. */
export function normalizeCustomerSearch(value: string): string {
  return value.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i')
}

const filler = new Set(['isteyen', 'isteyenler', 'istiyor', 'istiyorum', 'arayan', 'ariyan', 'arayanlar', 'ariyor', 'ariyorum', 'almak', 'kiralamak', 'musteri', 'musteriler', 'musterileri', 'olan', 'olanlar', 'bul', 'getir', 'goster', 'listele', 'lutfen', 'gosterebilir', 'gosterir', 'misin', 'misiniz', 'bana', 'bir', 've', 'ile', 'icin', 'da', 'de'])
const aliases: Record<string, string[]> = {
  daire: ['daire', 'konut'], ev: ['ev', 'konut', 'daire'], konut: ['konut', 'daire', 'ev'],
  dukkan: ['dukkan', 'magaza'], kiralik: ['kiralik'], satilik: ['satilik'],
  asansorlu: ['asansor'], bahceli: ['bahce'], havuzlu: ['havuz'], otoparkli: ['otopark'],
}
const requestFields = ['kategori', 'islemTipi', 'sehir', 'ilce', 'mahalle', 'semtBolge', 'adresAra', 'ozellikler', 'manzara', 'ekCephe', 'isitma', 'ozelKriterler', 'aciklama']

export type SearchableCustomer = {
  adSoyad: string; firmaAdi: string | null; telefon: string; telefon2: string | null;
  email: string; sehir: string | null; ilce: string | null; mahalle: string | null;
  etiketler: string | null; ozelNot: string | null; talepler: unknown;
}

function words(value: string): string[] {
  return normalizeCustomerSearch(value).match(/[a-z0-9]+(?:\+[0-9]+)?/g) ?? []
}

export function createCustomerSearch(query: string): (customer: SearchableCustomer) => boolean {
  const normalized = normalizeCustomerSearch(query.trim())
  if (!normalized) return () => true
  // Apostrophes and locative suffixes: Hocacihan'da / Hocacihan’da / Hocacihanda.
  const tokens = words(normalized.replace(/['’](?:daki|deki|dan|den|da|de)\b/g, ''))
  const meaningful = tokens.filter((token) => !filler.has(token))
  const terms = (meaningful.length ? meaningful : tokens).map((token) => {
    const stem = token.length > 7 ? token.replace(/(?:daki|deki|da|de)$/, '') : token
    return aliases[stem] ?? [stem]
  })
  const requestIntent = tokens.some((token) => filler.has(token) && !['ve', 'ile', 'da', 'de', 'bir'].includes(token))
    || terms.some((term) => term.some((word) => ['konut', 'daire', 'arsa', 'ticari', 'kiralik', 'satilik', 'dukkan', 'villa', 'tarla'].includes(word)))
  const matches = (values: unknown[]) => {
    const searchable = values.flatMap((value) => Array.isArray(value) ? value : [value])
      .filter((value): value is string => typeof value === 'string').flatMap(words)
    return terms.length > 0 && terms.every((alternatives) => alternatives.some((term) => searchable.some((word) => word === term || (term.length >= 4 && word.startsWith(term)))))
  }
  return (customer) => {
    // Keep ordinary name, company, email and formatted telephone searches working.
    if ([customer.adSoyad, customer.firmaAdi, customer.email].some((value) => value && normalizeCustomerSearch(value).includes(normalized))) return true
    if (/^[+\d\s().-]+$/.test(normalized)) {
      const digits = normalized.replace(/\D/g, '')
      if (digits && [customer.telefon, customer.telefon2].some((value) => value?.replace(/\D/g, '').includes(digits))) return true
    }
    // Every term must match ONE request, never separate requests or the customer's home address.
    if (Array.isArray(customer.talepler) && customer.talepler.some((request) => {
      if (!request || typeof request !== 'object' || Array.isArray(request)) return false
      const fields = request as Record<string, unknown>
      return matches([...requestFields.map((key) => fields[key]), fields.odaMin && fields.odaMax ? `${fields.odaMin}+${fields.odaMax}` : ''])
    })) return true
    return !requestIntent && matches([customer.adSoyad, customer.firmaAdi, customer.email, customer.sehir, customer.ilce, customer.mahalle, customer.etiketler, customer.ozelNot])
  }
}
