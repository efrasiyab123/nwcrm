import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

export class AssistantInputError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

export type AssistantIntent = {
  action: 'search_customers' | 'plan_task' | 'list_tasks' | 'clarify' | 'chat' | 'create_customer' | 'search_properties' | 'read_tapu' | 'customer_details' | 'update_customer' | 'add_request' | 'create_property' | 'match_properties'
  query: string
  title: string
  date: string
  time: string
  customerQuery: string
  participantName: string
  kind: 'meeting' | 'reminder'
  question: string
  name: string
  phone: string
  email: string
  note: string
  city: string
  district: string
  category: string
  transaction: string
  price: string
  currency: string
  rooms: string
  area: string
  netArea: string
  neighborhood: string
  address: string
}
export const intentSchema = {
  type: 'object', additionalProperties: false,
  properties: {
    action: { type: 'string', enum: ['search_customers', 'plan_task', 'list_tasks', 'clarify', 'chat', 'create_customer', 'search_properties', 'read_tapu', 'customer_details', 'update_customer', 'add_request', 'create_property', 'match_properties'] },
    rooms: { type: 'string' }, area: { type: 'string' }, netArea: { type: 'string' }, neighborhood: { type: 'string' }, address: { type: 'string' },
    city: { type: 'string' }, district: { type: 'string' }, category: { type: 'string' }, transaction: { type: 'string', enum: ['Sale', 'Rent', ''] }, price: { type: 'string' }, currency: { type: 'string' },
    name: { type: 'string' }, phone: { type: 'string' }, email: { type: 'string' }, note: { type: 'string' },
    query: { type: 'string' }, title: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' },
    customerQuery: { type: 'string' }, participantName: { type: 'string' }, kind: { type: 'string', enum: ['meeting', 'reminder'] }, question: { type: 'string' },
  },
  required: ['action'],
}
// Each operation has its own argument contract, preventing a model from omitting
// city/category while still emitting a syntactically valid action.
const operationFields: Record<AssistantIntent['action'], string[]> = {
  chat: ['question'], clarify: ['question'], search_customers: ['query'],
  list_tasks: [], plan_task: ['title', 'date', 'time', 'kind', 'customerQuery', 'participantName'],
  create_customer: ['name', 'phone', 'email', 'note'],
  customer_details: ['customerQuery'], update_customer: ['customerQuery', 'name', 'phone', 'email', 'note'],
  add_request: ['customerQuery', 'city', 'district', 'category', 'transaction', 'price', 'currency', 'note'],
  search_properties: ['query', 'price', 'currency'], match_properties: ['customerQuery'],
  create_property: ['title', 'city', 'district', 'category', 'transaction', 'price', 'currency', 'note', 'rooms', 'area', 'netArea', 'neighborhood', 'address'],
  read_tapu: ['query'],
}
export const modelIntentSchema = {
  anyOf: Object.entries(operationFields).map(([action, fields]) => ({
    type: 'object', additionalProperties: false,
    properties: { action: { type: 'string', enum: [action] }, ...Object.fromEntries(fields.map(field => [field, intentSchema.properties[field as keyof typeof intentSchema.properties]])) },
    required: ['action', ...fields],
  })),
}
// Claude structured outputs need one flat object with every field present;
// unused fields come back as empty strings and parseIntent treats them as absent.
export const claudeIntentSchema = { ...intentSchema, required: Object.keys(intentSchema.properties) }
export function parseIntent(value: unknown): AssistantIntent {
  if (!value || typeof value !== 'object') throw new AssistantInputError('Asistan yanıtı okunamadı. İsteğinizi tekrar yazın.')
  const b = { query: '', title: '', date: '', time: '', customerQuery: '', participantName: '', kind: 'meeting', question: '', name: '', phone: '', email: '', note: '', city: '', district: '', category: '', transaction: '', price: '', currency: '', rooms: '', area: '', netArea: '', neighborhood: '', address: '', ...value } as Record<string, unknown>
  for (const key of Object.keys(intentSchema.properties)) if (typeof b[key] !== 'string' || (b[key] as string).length > 1000) throw new AssistantInputError('Asistan yanıtı geçersiz.')
  if (!intentSchema.properties.action.enum.includes(b.action as string) || !['meeting', 'reminder'].includes(b.kind as string)) throw new AssistantInputError('Desteklenmeyen asistan işlemi.')
  const transaction = String(b.transaction).toLocaleLowerCase('tr-TR')
  if (['satılık', 'satilik', 'sale'].includes(transaction)) b.transaction = 'Sale'
  if (['kiralık', 'kiralik', 'rent'].includes(transaction)) b.transaction = 'Rent'
  return b as AssistantIntent
}
export function istanbulDateTime(date: string, time: string, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new AssistantInputError('Gün ve saati açıkça belirtin; örneğin yarın 17:00.')
  const parsed = new Date(`${date}T${time}:00+03:00`)
  if (!Number.isFinite(parsed.getTime()) || new Date(parsed.getTime() + 10800000).toISOString().slice(0, 16) !== `${date}T${time}`) throw new AssistantInputError('Geçerli bir tarih belirtin.')
  if (parsed.getTime() <= now) throw new AssistantInputError('Gelecekteki bir gün ve saat seçin.')
  if (parsed.getTime() > now + 366 * 86400000) throw new AssistantInputError('En fazla bir yıl ilerisi için plan oluşturulabilir.')
  return parsed.toISOString()
}
export function meetingParticipant(name: string, matches: { id: string; adSoyad: string }[]) {
  const customer = matches.length === 1 ? matches[0] : undefined
  return { customerId: customer?.id, customerName: customer?.adSoyad, participantName: customer ? undefined : name.trim() || undefined }
}
export function planningDate(message: string, modelDate: string, now = new Date()) {
  const text = message.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })
  const day = new Date(`${today}T00:00:00Z`)
  let offset: number | undefined
  if (/\bbugun\b/.test(text)) offset = 0
  else if (/\byarin\b/.test(text)) offset = 1
  else {
    const days = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi']
    const matches = days.map((name, index) => ({ index, found: new RegExp(`\\b${name}\\b`).test(text) })).filter(d => d.found)
    if (matches.length === 1) {
      const target = matches[0].index
      offset = (target - day.getUTCDay() + 7) % 7
      if (/\b(haftaya|gelecek hafta|onumuzdeki hafta)\b/.test(text)) offset = 7 - ((day.getUTCDay() + 6) % 7) + ((target + 6) % 7)
    }
  }
  if (offset === undefined) return modelDate
  day.setUTCDate(day.getUTCDate() + offset)
  return day.toISOString().slice(0, 10)
}
export type AssistantDraft = { durationMinutes?: number; id: string; actorId: string; title: string; dueDate: string; kind: 'meeting' | 'reminder'; customerId?: string; customerName?: string; participantName?: string; expires: number }
export function signDraft(input: Omit<AssistantDraft, 'id' | 'expires'>, secret: string, now = Date.now()) {
  if (!secret) throw new AssistantInputError('Asistan sunucu ayarı eksik.')
  const draft: AssistantDraft = { ...input, id: randomUUID(), expires: now + 15 * 60000 }
  const payload = Buffer.from(JSON.stringify(draft)).toString('base64url')
  return { draft, token: `${payload}.${createHmac('sha256', secret).update(payload).digest('base64url')}` }
}
export function verifyDraft(token: string, actorId: string, secret: string, now = Date.now()): AssistantDraft {
  if (!secret || token.length > 6000) throw new AssistantInputError('Geçersiz plan.')
  const [payload, mac, extra] = token.split('.')
  const expected = createHmac('sha256', secret).update(payload || '').digest()
  const actual = Buffer.from(mac || '', 'base64url')
  if (extra || actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new AssistantInputError('Plan doğrulanamadı.')
  const draft = JSON.parse(Buffer.from(payload, 'base64url').toString()) as AssistantDraft
  if (draft.actorId !== actorId || draft.expires <= now || Date.parse(draft.dueDate) <= now) throw new AssistantInputError('Planın süresi doldu. Yeniden hazırlayın.')
  return draft
}
