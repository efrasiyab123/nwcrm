// Property-showing certificate (yer gösterme belgesi): input checks, numbering and PDF text.
// The wording is a starting template; the office should have it reviewed by its lawyer.

export type ShowingProperty = { id: string; title: string; address: string; parcel: string; price: string }
export type ShowingInput = {
  propertyIds: string[]
  showingAt: Date
  customerTc: string
  serviceFee: string
  notes: string
  customerSignature: Buffer
  advisorSignature: Buffer | null
}

const MAX_SIGNATURE_BYTES = 300 * 1024
const PNG_PREFIX = 'data:image/png;base64,'
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47])

export function signatureFromDataUrl(value: unknown, label: string, required: boolean): Buffer | null {
  if (value == null || value === '') {
    if (required) throw new Error(`${label} imzası gerekli.`)
    return null
  }
  if (typeof value !== 'string' || !value.startsWith(PNG_PREFIX)) throw new Error(`${label} imzası geçersiz.`)
  const bytes = Buffer.from(value.slice(PNG_PREFIX.length), 'base64')
  if (bytes.length < 200 || bytes.length > MAX_SIGNATURE_BYTES || !bytes.subarray(0, 4).equals(PNG_MAGIC)) throw new Error(`${label} imzası geçersiz veya çok büyük.`)
  return bytes
}

export function validateShowing(body: unknown): ShowingInput {
  if (!body || typeof body !== 'object') throw new Error('Belge bilgileri gerekli.')
  const b = body as Record<string, unknown>
  const propertyIds = Array.isArray(b.propertyIds) ? [...new Set(b.propertyIds.filter((x): x is string => typeof x === 'string' && !!x))] : []
  if (!propertyIds.length) throw new Error('Gösterilen en az bir ilan seçin.')
  if (propertyIds.length > 10) throw new Error('Bir belgede en fazla 10 ilan olabilir.')
  const showingAt = new Date(typeof b.showingAt === 'string' ? b.showingAt : '')
  if (!Number.isFinite(showingAt.getTime())) throw new Error('Gösterim tarihini seçin.')
  if (showingAt.getTime() > Date.now() + 7 * 86400000) throw new Error('Gösterim tarihi ileri bir tarih olamaz.')
  const customerTc = typeof b.customerTc === 'string' ? b.customerTc.replace(/\s/g, '') : ''
  if (customerTc && !/^\d{11}$/.test(customerTc)) throw new Error('T.C. kimlik numarası 11 haneli olmalı.')
  const text = (key: string, max: number) => (typeof b[key] === 'string' ? (b[key] as string).trim().slice(0, max) : '')
  return {
    propertyIds,
    showingAt,
    customerTc,
    serviceFee: text('serviceFee', 200),
    notes: text('notes', 2000),
    customerSignature: signatureFromDataUrl(b.customerSignature, 'Müşteri', true)!,
    advisorSignature: signatureFromDataUrl(b.advisorSignature, 'Danışman', false),
  }
}

export const certificateNumber = (year: number, sequence: number) => `YG-${year}-${String(sequence).padStart(4, '0')}`

export function showingSections(c: {
  number: string
  showingAt: Date
  officeName: string
  advisorName: string
  customerName: string
  customerTc: string
  customerPhone: string
  serviceFee: string
  notes: string
  properties: ShowingProperty[]
}) {
  const when = c.showingAt.toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Istanbul' })
  return [
    {
      title: 'BELGE BİLGİLERİ',
      paragraphs: [`Belge no: ${c.number}`, `Gösterim tarihi: ${when}`, `Ofis: New World Emlak · ${c.officeName}`, `Gösteren danışman: ${c.advisorName}`],
    },
    {
      title: 'MÜŞTERİ',
      paragraphs: [`Ad soyad: ${c.customerName}`, ...(c.customerTc ? [`T.C. kimlik no: ${c.customerTc}`] : []), ...(c.customerPhone ? [`Telefon: ${c.customerPhone}`] : [])],
    },
    {
      title: 'GÖSTERİLEN TAŞINMAZLAR',
      paragraphs: c.properties.map((p, i) => `${i + 1}. ${p.title}${p.address ? ` — ${p.address}` : ''}${p.parcel ? ` (Ada/parsel: ${p.parcel})` : ''}${p.price ? ` · İlan bedeli: ${p.price}` : ''}`),
    },
    {
      title: 'BEYAN',
      paragraphs: [
        `Yukarıda adı geçen müşteri, belirtilen taşınmaz(lar)ın New World Emlak tarafından kendisine yukarıdaki tarihte gösterildiğini kabul eder. Bu taşınmaz(lar)ın satış veya kiralama işleminin, gösterim tarihinden itibaren doğrudan veya üçüncü kişiler aracılığıyla gerçekleşmesi halinde aşağıdaki hizmet bedelini ödemeyi kabul eder.`,
        `Hizmet bedeli: ${c.serviceFee || 'Taraflarca ayrıca belirlenecektir'}`,
        ...(c.notes ? [`Notlar: ${c.notes}`] : []),
        'Bu belge iki nüsha olarak düzenlenmiş ve elektronik ortamda imzalanmıştır.',
      ],
    },
  ]
}
