import type { Prisma } from '@prisma/client'
import { parseTrDecimalInput } from './tr-number-input'

type Member = { officeId: string; networkAdmin: boolean }

/** Gösterim değerlendirmeleri müşteri verisi içerir: yalnızca kaydı giren ofis görür (genel merkez yöneticisi hepsini). */
export function showingFeedbackOfficeWhere(member: Member): Prisma.ShowingFeedbackWhereInput {
  return member.networkAdmin ? {} : { officeId: member.officeId }
}

export const SHOWING_FEEDBACK_CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const

/** Arka sayfadaki kutucuklar — PDF, giriş formu ve liste aynı etiketleri kullanır. */
export const PAYMENT_METHODS = [
  ['PESIN', 'Peşin'],
  ['KREDI', 'Banka kredisi'],
  ['VADELI', 'Vadeli / taksitli'],
  ['TAKAS', 'Takaslı'],
] as const

export const PURCHASE_TIMELINES = [
  ['HEMEN', 'Hemen'],
  ['1_3', '1-3 ay içinde'],
  ['3_6', '3-6 ay içinde'],
  ['6_PLUS', '6 aydan sonra'],
  ['ARASTIRIYOR', 'Sadece araştırıyor'],
] as const

export const EXCHANGE_TYPES = [
  ['DAIRE', 'Daire / konut'],
  ['ARSA', 'Arsa / tarla'],
  ['ISYERI', 'İşyeri'],
  ['ARAC', 'Araç'],
  ['DIGER', 'Diğer'],
] as const

export const optionLabel = (list: readonly (readonly [string, string])[], value: string) => list.find(([v]) => v === value)?.[1] ?? ''

export type ShowingFeedbackInput = {
  showingDate: Date
  visitorName: string
  visitorPhone: string
  comments: string
  weaknesses: string
  offerPrice: number | null
  offerCurrency: string
  paymentMethods: string[]
  downPayment: number | null
  termMonths: number | null
  monthlyInstallment: number | null
  purchaseTimeline: string
  exchangeType: string
  exchangeDetails: string
  exchangeValue: number | null
  notes: string
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function amount(v: unknown, label: string): number | null {
  let n: number | null = null
  if (typeof v === 'number') n = v
  else if (typeof v === 'string' && v.trim()) {
    n = parseTrDecimalInput(v)
    if (n == null) throw new Error(`${label} sayı olmalı (ör. 4.250.000)`)
  }
  if (n != null && (!Number.isFinite(n) || n < 0 || n >= 1e15)) throw new Error(`${label} geçersiz`)
  return n
}

const oneOf = (list: readonly (readonly [string, string])[], v: unknown) => (typeof v === 'string' && list.some(([k]) => k === v) ? v : '')

/** Formdan gelen veriyi doğrular. Hata varsa Türkçe mesaj fırlatır. */
export function parseShowingFeedbackInput(body: unknown): ShowingFeedbackInput {
  const src = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const rawDate = text(src.showingDate, 30)
  const showingDate = rawDate ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? `${rawDate}T12:00:00` : rawDate) : new Date()
  if (Number.isNaN(showingDate.getTime())) throw new Error('Gösterim tarihi geçersiz')

  let termMonths: number | null = null
  if (src.termMonths != null && String(src.termMonths).trim() !== '') {
    termMonths = Number(String(src.termMonths).replace(/\D/g, ''))
    if (!Number.isInteger(termMonths) || termMonths < 1 || termMonths > 360) throw new Error('Vade 1-360 ay arası olmalı')
  }

  const currency = text(src.offerCurrency, 8).toUpperCase().replace('TL', 'TRY')
  const methods = Array.isArray(src.paymentMethods) ? src.paymentMethods.filter((m) => PAYMENT_METHODS.some(([k]) => k === m)) : []
  const input: ShowingFeedbackInput = {
    showingDate,
    visitorName: text(src.visitorName, 120),
    visitorPhone: text(src.visitorPhone, 40),
    comments: text(src.comments, 3000),
    weaknesses: text(src.weaknesses, 3000),
    offerPrice: amount(src.offerPrice, 'Teklif fiyatı'),
    offerCurrency: (SHOWING_FEEDBACK_CURRENCIES as readonly string[]).includes(currency) ? currency : 'TRY',
    paymentMethods: [...new Set(methods as string[])],
    downPayment: amount(src.downPayment, 'Peşinat'),
    termMonths,
    monthlyInstallment: amount(src.monthlyInstallment, 'Aylık taksit'),
    purchaseTimeline: oneOf(PURCHASE_TIMELINES, src.purchaseTimeline),
    exchangeType: oneOf(EXCHANGE_TYPES, src.exchangeType),
    exchangeDetails: text(src.exchangeDetails, 3000),
    exchangeValue: amount(src.exchangeValue, 'Takas değeri'),
    notes: text(src.notes, 3000),
  }
  const filled =
    input.visitorName || input.visitorPhone || input.comments || input.weaknesses || input.offerPrice != null ||
    input.paymentMethods.length || input.downPayment != null || input.termMonths != null || input.purchaseTimeline ||
    input.exchangeType || input.exchangeDetails || input.exchangeValue != null || input.notes
  if (!filled) throw new Error('En az bir alanı doldurun (ad soyad, telefon, yorum, teklif, takas veya not)')
  return input
}

export const showingFeedbackSelect = {
  id: true,
  propertyId: true,
  showingDate: true,
  visitorName: true,
  visitorPhone: true,
  comments: true,
  weaknesses: true,
  offerPrice: true,
  offerCurrency: true,
  paymentMethods: true,
  downPayment: true,
  termMonths: true,
  monthlyInstallment: true,
  purchaseTimeline: true,
  exchangeType: true,
  exchangeDetails: true,
  exchangeValue: true,
  notes: true,
  createdAt: true,
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  property: { select: { id: true, title: true, price: true, currency: true, district: true, city: true } },
} satisfies Prisma.ShowingFeedbackSelect

type Row = Prisma.ShowingFeedbackGetPayload<{ select: typeof showingFeedbackSelect }>

const num = (d: Prisma.Decimal | null) => (d == null ? null : Number(d))

/** API yanıtı: Decimal → number, kişi adı birleştirilmiş. */
export function serializeShowingFeedback(row: Row) {
  const { createdBy, offerPrice, downPayment, monthlyInstallment, exchangeValue, ...rest } = row
  return {
    ...rest,
    offerPrice: num(offerPrice),
    downPayment: num(downPayment),
    monthlyInstallment: num(monthlyInstallment),
    exchangeValue: num(exchangeValue),
    advisorName: createdBy ? [createdBy.firstName, createdBy.lastName].filter(Boolean).join(' ') || createdBy.email : '',
    createdById: createdBy?.id ?? null,
  }
}

export type ShowingFeedbackDto = ReturnType<typeof serializeShowingFeedback>
