import { prisma } from '@/lib/db'

// Meta WhatsApp Cloud API ile onaylı carousel template mesajı gönderimi.
// Sadece resmi Cloud API kullanılır (WATI/Interakt vb. yok).

export type WhatsappConfig = {
  accessToken: string
  phoneNumberId: string
  apiVersion: string
  defaultLanguage: string
}

export type CarouselButton = {
  subType: 'quick_reply' | 'url'
  text?: string // url buton için dinamik URL ek parçası
  payload?: string // quick_reply için payload
}

export type CarouselCardInput = {
  imageUrl: string
  bodyParams?: string[]
  buttons?: CarouselButton[]
}

export type CardInputPayload = {
  imageUrl?: string
  title?: string
  description?: string
  bodyParams?: string[]
  buttons?: { subType?: string; text?: string; payload?: string }[]
}

// API'ye gelen ham kart verisini normalize eder (validasyon/temizlik).
export function normalizeCards(rawCards: CardInputPayload[]) {
  return (Array.isArray(rawCards) ? rawCards : [])
    .filter((c) => c && String(c.imageUrl || '').trim())
    .map((c, i) => ({
      sortOrder: i,
      imageUrl: String(c.imageUrl || '').trim(),
      title: c.title ? String(c.title).trim() : null,
      description: c.description ? String(c.description).trim() : null,
      bodyParams: Array.isArray(c.bodyParams) ? c.bodyParams.map((x) => String(x)) : [],
      buttons: Array.isArray(c.buttons)
        ? c.buttons
            .filter((b) => b && (b.subType === 'url' || b.subType === 'quick_reply'))
            .map((b) => ({
              subType: b.subType === 'url' ? 'url' : 'quick_reply',
              text: b.text ? String(b.text) : '',
              payload: b.payload ? String(b.payload) : '',
            }))
        : [],
    }))
}

export type SendCarouselInput = {
  toPhone: string
  templateName: string
  languageCode: string
  bodyParams?: string[]
  cards: CarouselCardInput[]
}

export type SendResult = {
  ok: boolean
  status: number
  messageId?: string
  error?: string
  response: unknown
}

const ENV_FALLBACK = {
  accessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
  phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  apiVersion: process.env.WHATSAPP_API_VERSION || 'v23.0',
  defaultLanguage: process.env.WHATSAPP_DEFAULT_LANGUAGE || 'tr',
}

// Önce DB ayarlarını, yoksa ortam değişkenlerini kullan.
export async function getWhatsappConfig(): Promise<WhatsappConfig> {
  const row =
    (await prisma.whatsappSetting.findFirst({ where: { isActive: true }, orderBy: { updatedAt: 'desc' } })) ||
    (await prisma.whatsappSetting.findFirst({ orderBy: { updatedAt: 'desc' } }))
  return {
    accessToken: row?.accessToken || ENV_FALLBACK.accessToken,
    phoneNumberId: row?.phoneNumberId || ENV_FALLBACK.phoneNumberId,
    apiVersion: row?.apiVersion || ENV_FALLBACK.apiVersion,
    defaultLanguage: row?.defaultLanguage || ENV_FALLBACK.defaultLanguage,
  }
}

// Telefon numarasını E.164 benzeri saf rakam formatına indirger.
export function normalizePhone(input: string): string {
  return String(input || '').replace(/[^\d]/g, '')
}

// WhatsApp görseli yalnızca public HTTPS URL'den çekebilir.
// Göreli (/api/media/..., /uploads/...) yüklenen görselleri mutlak URL'ye çevirir.
export function getPublicBaseUrl(): string {
  return (process.env.PUBLIC_BASE_URL || process.env.NEXTAUTH_URL || '').replace(/\/$/, '')
}

export function resolvePublicImageUrl(imageUrl: string, baseUrl?: string): string {
  const u = String(imageUrl || '').trim()
  if (!u) return u
  if (/^https?:\/\//i.test(u)) return u
  const base = (baseUrl ?? getPublicBaseUrl()).replace(/\/$/, '')
  if (!base) return u
  return u.startsWith('/') ? `${base}${u}` : `${base}/${u}`
}

function buildCardComponents(card: CarouselCardInput) {
  const components: unknown[] = [
    {
      type: 'header',
      parameters: [{ type: 'image', image: { link: card.imageUrl } }],
    },
  ]

  const bodyParams = (card.bodyParams || []).filter((p) => p != null && String(p).length > 0)
  if (bodyParams.length) {
    components.push({
      type: 'body',
      parameters: bodyParams.map((text) => ({ type: 'text', text: String(text) })),
    })
  }

  ;(card.buttons || []).forEach((btn, index) => {
    if (btn.subType === 'url') {
      components.push({
        type: 'button',
        sub_type: 'url',
        index: String(index),
        parameters: [{ type: 'text', text: String(btn.text || '') }],
      })
    } else {
      components.push({
        type: 'button',
        sub_type: 'quick_reply',
        index: String(index),
        parameters: [{ type: 'payload', payload: String(btn.payload || '') }],
      })
    }
  })

  return components
}

// Meta Cloud API'nin beklediği template mesaj gövdesini üretir.
export function buildCarouselPayload(input: SendCarouselInput) {
  const components: unknown[] = []

  const bodyParams = (input.bodyParams || []).filter((p) => p != null && String(p).length > 0)
  if (bodyParams.length) {
    components.push({
      type: 'body',
      parameters: bodyParams.map((text) => ({ type: 'text', text: String(text) })),
    })
  }

  components.push({
    type: 'carousel',
    cards: input.cards.map((card, i) => ({
      card_index: i,
      components: buildCardComponents(card),
    })),
  })

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizePhone(input.toPhone),
    type: 'template',
    template: {
      name: input.templateName,
      language: { code: input.languageCode },
      components,
    },
  }
}

export type SendSimpleTemplateInput = {
  toPhone: string
  templateName: string
  languageCode: string
  bodyParams?: string[]
}

export type WhatsappScenarioKey =
  | 'welcome'
  | 'listing_suggestion'
  | 'portfolio_showcase'
  | 'holiday'
  | 'subscription_cancel'
  | 'appointment_reminder'

export type ScenarioPayload = {
  templateName: string
  bodyParams: string[]
}

const scenarioConfig: Record<WhatsappScenarioKey, { templateName: string; defaults: string[] }> = {
  welcome: { templateName: 'crm_welcome', defaults: ['Değerli müşterimiz'] },
  listing_suggestion: { templateName: 'crm_listing_suggestion', defaults: ['Değerli müşterimiz', 'size uygun daire'] },
  portfolio_showcase: { templateName: 'crm_portfolio_showcase', defaults: ['Yeni portföylerimiz sizin için hazır'] },
  holiday: { templateName: 'crm_holiday_greeting', defaults: ['Bayramınızı kutlarız'] },
  subscription_cancel: { templateName: 'crm_subscription_cancel', defaults: ['abonelik', 'iptal'] },
  appointment_reminder: { templateName: 'crm_appointment_reminder', defaults: ['Randevu hatırlatma'] },
}

export function buildScenarioPayload(scenario: string, params?: string[]): ScenarioPayload | null {
  const key = String(scenario || '').trim() as WhatsappScenarioKey
  const preset = scenarioConfig[key]
  if (!preset) return null
  const bodyParams = Array.isArray(params) && params.length ? params.map((x) => String(x)) : preset.defaults
  return {
    templateName: preset.templateName,
    bodyParams,
  }
}

// Basit (gövde değişkenli) bir template mesajı gönderir. Bağlantı testi / standart template'ler için.
export function buildSimpleTemplatePayload(input: SendSimpleTemplateInput) {
  const components: unknown[] = []
  const bodyParams = (input.bodyParams || []).filter((p) => p != null && String(p).length > 0)
  if (bodyParams.length) {
    components.push({
      type: 'body',
      parameters: bodyParams.map((text) => ({ type: 'text', text: String(text) })),
    })
  }

  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: normalizePhone(input.toPhone),
    type: 'template',
    template: {
      name: input.templateName,
      language: { code: input.languageCode },
      ...(components.length ? { components } : {}),
    },
  }
}

async function postToCloudApi(config: WhatsappConfig, payload: unknown): Promise<SendResult> {
  if (!config.accessToken || !config.phoneNumberId) {
    return { ok: false, status: 0, error: 'WhatsApp erişim bilgileri (token / phone number ID) eksik.', response: null }
  }

  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`

  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch (err) {
    return { ok: false, status: 0, error: err instanceof Error ? err.message : 'Ağ hatası', response: null }
  }

  const data = (await res.json().catch(() => ({}))) as {
    messages?: { id?: string }[]
    error?: { message?: string; error_data?: { details?: string } }
  }

  if (!res.ok) {
    const message = data?.error?.error_data?.details || data?.error?.message || `HTTP ${res.status}`
    return { ok: false, status: res.status, error: message, response: data }
  }

  return { ok: true, status: res.status, messageId: data?.messages?.[0]?.id, response: data }
}

export async function sendSimpleTemplate(config: WhatsappConfig, input: SendSimpleTemplateInput): Promise<SendResult> {
  return postToCloudApi(config, buildSimpleTemplatePayload(input))
}

export async function sendCarouselTemplate(config: WhatsappConfig, input: SendCarouselInput): Promise<SendResult> {
  return postToCloudApi(config, buildCarouselPayload(input))
}

export async function delayMs(ms: number) {
  if (!Number.isFinite(ms) || ms <= 0) return
  await new Promise((resolve) => setTimeout(resolve, ms))
}
