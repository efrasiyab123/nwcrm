import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from './db'
import { permits, type currentAccess } from './access-control'
import { oneCustomer, customerScope, propertyScope } from './crm-assistant-data'
import { AssistantInputError, type AssistantIntent, parseIntent } from './crm-assistant-rules'
import { normalizedPhone } from './crm-workflow'

type Actor = NonNullable<Awaited<ReturnType<typeof currentAccess>>>
type Change = { id: string; actorId: string; expires: number; action: 'update_customer' | 'add_request' | 'create_property'; target?: string; version?: string; fields: Record<string, string>; title: string; photoIds?: string[] }
const secret = () => { if (!process.env.NEXTAUTH_SECRET) throw new AssistantInputError('Sunucu ayarı eksik.'); return process.env.NEXTAUTH_SECRET }
function encode(change: Change) {
  const payload = Buffer.from(JSON.stringify(change)).toString('base64url')
  return `change.${payload}.${createHmac('sha256', secret()).update(payload).digest('base64url')}`
}
function decode(token: string, actorId: string) {
  if (token.length > 12000) throw new AssistantInputError('Geçersiz işlem.')
  const [prefix, payload, signature, extra] = token.split('.')
  const expected = createHmac('sha256', secret()).update(payload || '').digest()
  const actual = Buffer.from(signature || '', 'base64url')
  if (prefix !== 'change' || extra || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new AssistantInputError('İşlem doğrulanamadı.')
  const change = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Change
  if (change.actorId !== actorId || change.expires <= Date.now()) throw new AssistantInputError('İşlemin süresi doldu. Yeniden hazırlayın.')
  return change
}
export async function prepareChange(actor: Actor, intent: AssistantIntent, conversationId?: string) {
  const fields: Record<string, string> = {}
  const action = intent.action as Change['action']
  const change: Change = { id: randomUUID(), actorId: actor.id, expires: Date.now() + 900000, action, fields, title: '' }
  if (action === 'create_property') {
    if (!permits(actor, 'ilan.ekle')) throw new AssistantInputError('İlan ekleme yetkiniz yok.', 403)
    if (!intent.title || !intent.city || !['Sale', 'Rent'].includes(intent.transaction) || !intent.category) throw new AssistantInputError('İlanın başlığını, şehrini, türünü (daire/arsa vb.) ve satılık mı kiralık mı olduğunu belirtin.')
    if (!intent.price || !Number.isFinite(Number(intent.price)) || Number(intent.price) <= 0 || !['TRY', 'USD', 'EUR', 'GBP'].includes(intent.currency)) throw new AssistantInputError('İlanın fiyatını ve para birimini de belirtin.')
    Object.assign(fields, { title: intent.title, city: intent.city, district: intent.district, propertyType: intent.category, type: intent.transaction, price: intent.price, currency: intent.currency, description: intent.note, rooms: intent.rooms, sqftGross: intent.area, sqftNet: intent.netArea, neighborhood: intent.neighborhood, address: intent.address })
    for (const key of ['sqftGross', 'sqftNet']) if (fields[key] && (!Number.isFinite(Number(fields[key])) || Number(fields[key]) <= 0 || Number(fields[key]) > 10000000)) throw new AssistantInputError('Metrekare bilgisi geçerli bir sayı olmalı.')
    if (fields.sqftGross && fields.sqftNet && Number(fields.sqftNet) > Number(fields.sqftGross)) throw new AssistantInputError('Net metrekare brüt metrekareden büyük olamaz.')
    change.title = `Yeni ilan: ${intent.title}`
    if (typeof conversationId === 'string') {
      const photos = await prisma.assistantAttachment.findMany({ where: { conversationId, conversation: { userId: actor.id }, propertyId: null, removed: false }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], select: { id: true } })
      change.photoIds = photos.map(photo => photo.id)
    }
  } else {
    if (!permits(actor, 'crm.musteri.duzenle')) throw new AssistantInputError('Müşteri düzenleme yetkiniz yok.', 403)
    const customer = await oneCustomer(actor, intent.customerQuery || intent.query)
    change.target = customer.id; change.version = customer.updatedAt.toISOString()
    if (action === 'add_request') {
      if (!intent.city || !['Sale', 'Rent'].includes(intent.transaction) || !intent.category) throw new AssistantInputError('Talep için şehir, gayrimenkul türü ve satılık/kiralık tercihini belirtin.')
      Object.assign(fields, { sehir: intent.city, ilce: intent.district, kategori: ['Daire', 'Apartment', 'ev', 'daire', 'Konut'].includes(intent.category) ? 'Konut' : intent.category, islemTipi: intent.transaction === 'Sale' ? 'Satılık' : 'Kiralık', aciklama: intent.note })
      if (intent.price) {
        if (!Number.isFinite(Number(intent.price)) || Number(intent.price) <= 0 || !['TRY', 'USD', 'EUR', 'GBP'].includes(intent.currency)) throw new AssistantInputError('Talep bütçesinin tutarını ve para birimini belirtin.')
        fields.butceMax = intent.price; fields.paraBirimi = intent.currency
      }
      change.title = `${customer.adSoyad}: yeni talep`
    } else {
      if (intent.name) fields.adSoyad = intent.name
      if (intent.phone) {
        if (!/^\+?[\d ()-]+$/.test(intent.phone) || !/^\d{7,15}$/.test(intent.phone.replace(/\D/g, ''))) throw new AssistantInputError('Geçerli bir telefon numarası belirtin.')
        fields.telefon = intent.phone
      }
      if (intent.email) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(intent.email)) throw new AssistantInputError('Geçerli bir e-posta adresi belirtin.')
        fields.email = intent.email
      }
      if (intent.note) fields.note = intent.note
      if (!Object.keys(fields).length) throw new AssistantInputError('Yeni adı, telefonu, e-postayı veya eklenecek notu belirtin.')
      change.title = `${customer.adSoyad}: bilgileri güncelle`
    }
  }
  const labels: Record<string, string> = { rooms: 'Oda', sqftGross: 'Brüt m²', sqftNet: 'Net m²', neighborhood: 'Mahalle', address: 'Adres', adSoyad: 'Ad soyad', telefon: 'Telefon', email: 'E-posta', note: 'Eklenecek not', title: 'Başlık', city: 'Şehir', district: 'İlçe', propertyType: 'Tür', type: 'İşlem', price: 'Fiyat', currency: 'Para birimi', description: 'Açıklama', sehir: 'Şehir', ilce: 'İlçe', kategori: 'Kategori', islemTipi: 'İşlem', aciklama: 'Açıklama', butceMax: 'En yüksek bütçe', paraBirimi: 'Para birimi' }
  const summary = Object.entries(fields).filter(([,v]) => v).map(([k,v]) => `${labels[k] || k}: ${v === 'Sale' ? 'Satılık' : v === 'Rent' ? 'Kiralık' : v}`).join('\n') + (change.photoIds?.length ? `\nEklenecek fotoğraf: ${change.photoIds.length} (ilk fotoğraf kapak)` : '')
  const similar = action === 'create_property' ? await prisma.property.findMany({ where: { AND: [propertyScope(actor), { title: fields.title, city: fields.city, price: Number(fields.price) }] }, take: 3, select: { id: true, title: true } }) : []
  return { links: similar.map(p => ({ label: 'Benzer mevcut ilan: ' + p.title, href: '/property/details/' + encodeURIComponent(p.id) })), message: similar.length ? 'Benzer bir ilan zaten var. Yeni kayıt oluşturmadan önce mevcut ilanı kontrol edin.' : 'Bu bilgileri kontrol edip kaydedebilirsiniz.', draft: { fields: action === 'create_property' ? fields : undefined, title: change.title, when: summary, token: encode(change), saveLabel: 'Değişiklikleri kaydet', hint: action === 'create_property' ? 'İlan CRM içinde oluşturulur; web sitesinde yayımlanmaz.' : 'Mevcut kayıt korunur; not ve talepler eklenir.' } }
}
export async function applyChange(actor: Actor, token: string) {
  const change = decode(token, actor.id)
  if (!permits(actor, change.action === 'create_property' ? 'ilan.ekle' : 'crm.musteri.duzenle')) throw new AssistantInputError('Bu işlem için yetkiniz yok.', 403)
  const result = await prisma.$transaction(async tx => {
    // Share the customer creation lock, so phone duplicates cannot race with manual entry.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
    if (change.target && !await tx.customer.count({ where: { AND: [customerScope(actor), { id: change.target }] } })) throw new AssistantInputError('Müşteriye artık erişiminiz yok.')
    const receipt = await tx.personnelActionLog.findFirst({ where: { userId: actor.id, action: 'CRM_ASSISTANT_APPLIED', entityId: change.id }, select: { payload: true } })
    if (receipt) return receipt.payload as { message: string; links: { label: string; href: string }[] }
    const f = change.fields
    let href: string
    if (change.action === 'create_property') {
      const photoIds = change.photoIds || []
      const photos = await tx.assistantAttachment.findMany({ where: { id: { in: photoIds }, conversation: { userId: actor.id }, propertyId: null, removed: false } })
      if (photos.length !== photoIds.length) throw new AssistantInputError('Fotoğraflar değişti. İlan taslağını yeniden hazırlayın.')
      const ordered = photoIds.map(id => photos.find(p => p.id === id)!)
      const row = await tx.property.create({ data: { id: `ai-${change.id}`, officeId: actor.officeId, title: f.title, type: f.type, propertyType: f.propertyType, status: 'Active', publishOnWebsite: false, price: Number(f.price), currency: f.currency, city: f.city, district: f.district || null, description: f.description || null, rooms: f.rooms || null, sqftGross: f.sqftGross ? Number(f.sqftGross) : null, sqftNet: f.sqftNet ? Number(f.sqftNet) : null, neighborhood: f.neighborhood || null, address: f.address || null, uploadedById: actor.id, portfolioAdvisorId: actor.id, mainimage: ordered[0]?.mediaKey, images: { create: ordered.map(p => ({ url: p.mediaKey })) } } })
      await tx.assistantAttachment.updateMany({ where: { id: { in: photoIds } }, data: { propertyId: row.id } })
      href = `/property/details/${encodeURIComponent(row.id)}`
    } else {
      const row = await tx.customer.findFirst({ where: { AND: [customerScope(actor), { id: change.target }] } })
      if (!row) throw new AssistantInputError('Müşteriye erişiminiz yok.')
      if (row.updatedAt.toISOString() !== change.version) throw new AssistantInputError('Müşteri bilgileri bu sırada değişti. İsteğinizi yeniden yazın.')
      const data: Prisma.CustomerUpdateManyMutationInput = {}
      if (change.action === 'add_request') {
        const previous = Array.isArray(row.talepler) ? row.talepler : []
        data.talepler = [...previous, { ...f, id: change.id, durum: 'Aktif' }] as Prisma.InputJsonValue
      } else {
        if (f.telefon) {
          const contacts = await tx.customer.findMany({ where: { id: { not: row.id } }, select: { telefon: true } })
          if (contacts.some(c => normalizedPhone(c.telefon) === normalizedPhone(f.telefon))) throw new AssistantInputError('Bu telefon numarasıyla başka bir müşteri zaten kayıtlı.')
          data.telefon = f.telefon
        }
        if (f.adSoyad) data.adSoyad = f.adSoyad
        if (f.email) data.email = f.email
        if (f.note) data.ozelNot = [row.ozelNot, f.note].filter(Boolean).join('\n')
      }
      const updated = await tx.customer.updateMany({ where: { id: row.id, updatedAt: row.updatedAt }, data })
      if (updated.count !== 1) throw new AssistantInputError('Müşteri bilgileri bu sırada değişti. İsteğinizi yeniden yazın.')
      href = `/customers/details?id=${encodeURIComponent(row.id)}`
    }
    const response = { message: `${change.title} — kaydedildi.`, links: [{ label: 'Kaydı aç', href }] }
    await tx.personnelActionLog.create({ data: { userId: actor.id, action: 'CRM_ASSISTANT_APPLIED', entityType: change.action === 'create_property' ? 'PROPERTY' : 'CUSTOMER', entityId: change.id, entityLabel: change.title, payload: { ...response, targetId: change.target || `ai-${change.id}`, fields: change.fields } as Prisma.InputJsonValue } })
    return response
  }, { timeout: 30000 })
  return result
}

export async function revisePropertyDraft(actor: Actor, token: string, patch: unknown, conversationId?: string) {
  const old = decode(token, actor.id)
  if (old.action !== 'create_property' || !patch || typeof patch !== 'object' || Array.isArray(patch)) throw new AssistantInputError('Geçersiz ilan taslağı.')
  const f = { ...old.fields }
  for (const [k, v] of Object.entries(patch)) {
    if (!['title','city','district','propertyType','type','price','currency','description','rooms','sqftGross','sqftNet','neighborhood','address'].includes(k) || typeof v !== 'string' || v.length > 1000) throw new AssistantInputError('Geçersiz ilan alanı.')
    f[k] = v.trim()
  }
  return prepareChange(actor, parseIntent({ action: 'create_property', title: f.title, city: f.city, district: f.district, category: f.propertyType, transaction: f.type, price: f.price, currency: f.currency, note: f.description, rooms: f.rooms || '', area: f.sqftGross || '', netArea: f.sqftNet || '', neighborhood: f.neighborhood || '', address: f.address || '' }), conversationId)
}
