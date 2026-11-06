import type { Prisma } from '@prisma/client'
import { parseTrDecimalInput } from './tr-number-input'

type Member = { officeId: string; networkAdmin: boolean }

/** Gösterim değerlendirmeleri müşteri verisi içerir: yalnızca kaydı giren ofis görür (genel merkez yöneticisi hepsini). */
export function showingFeedbackOfficeWhere(member: Member): Prisma.ShowingFeedbackWhereInput {
  return member.networkAdmin ? {} : { officeId: member.officeId }
}

export const SHOWING_FEEDBACK_CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'] as const

export type ShowingFeedbackInput = {
  showingDate: Date
  visitorName: string
  visitorPhone: string
  comments: string
  weaknesses: string
  offerPrice: number | null
  offerCurrency: string
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Formdan gelen veriyi doğrular. Hata varsa Türkçe mesaj fırlatır. */
export function parseShowingFeedbackInput(body: unknown): ShowingFeedbackInput {
  const src = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const rawDate = text(src.showingDate, 30)
  const showingDate = rawDate ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? `${rawDate}T12:00:00` : rawDate) : new Date()
  if (Number.isNaN(showingDate.getTime())) throw new Error('Gösterim tarihi geçersiz')

  let offerPrice: number | null = null
  if (typeof src.offerPrice === 'number') offerPrice = src.offerPrice
  else if (typeof src.offerPrice === 'string' && src.offerPrice.trim()) {
    offerPrice = parseTrDecimalInput(src.offerPrice)
    if (offerPrice == null) throw new Error('Teklif fiyatı sayı olmalı (ör. 4.250.000)')
  }
  if (offerPrice != null && (!Number.isFinite(offerPrice) || offerPrice < 0 || offerPrice >= 1e15)) throw new Error('Teklif fiyatı geçersiz')

  const currency = text(src.offerCurrency, 8).toUpperCase().replace('TL', 'TRY')
  const input: ShowingFeedbackInput = {
    showingDate,
    visitorName: text(src.visitorName, 120),
    visitorPhone: text(src.visitorPhone, 40),
    comments: text(src.comments, 3000),
    weaknesses: text(src.weaknesses, 3000),
    offerPrice,
    offerCurrency: (SHOWING_FEEDBACK_CURRENCIES as readonly string[]).includes(currency) ? currency : 'TRY',
  }
  if (!input.visitorName && !input.visitorPhone && !input.comments && !input.weaknesses && input.offerPrice == null)
    throw new Error('En az bir alanı doldurun (ad soyad, telefon, yorum veya teklif)')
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
  createdAt: true,
  createdBy: { select: { id: true, firstName: true, lastName: true, email: true } },
  property: { select: { id: true, title: true, price: true, currency: true, district: true, city: true } },
} satisfies Prisma.ShowingFeedbackSelect

type Row = Prisma.ShowingFeedbackGetPayload<{ select: typeof showingFeedbackSelect }>

/** API yanıtı: Decimal → number, kişi adı birleştirilmiş. */
export function serializeShowingFeedback(row: Row) {
  const { createdBy, offerPrice, ...rest } = row
  return {
    ...rest,
    offerPrice: offerPrice == null ? null : Number(offerPrice),
    advisorName: createdBy ? [createdBy.firstName, createdBy.lastName].filter(Boolean).join(' ') || createdBy.email : '',
    createdById: createdBy?.id ?? null,
  }
}

export type ShowingFeedbackDto = ReturnType<typeof serializeShowingFeedback>
