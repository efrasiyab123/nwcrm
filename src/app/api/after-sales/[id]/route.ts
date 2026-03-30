import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const includes = {
  customer: { select: { id: true, adSoyad: true, telefon: true, email: true } },
  owner: { select: { id: true, adSoyad: true, telefon: true, email: true } },
  property: {
    select: {
      id: true,
      title: true,
      city: true,
      district: true,
      status: true,
      price: true,
      currency: true,
      deletedAt: true,
    },
  },
}

type TimelineEntry = { at: string; text: string }

const priorityValues = ['Düşük', 'Orta', 'Yüksek', 'Acil']

const normalizePriority = (value: unknown): string => {
  if (typeof value !== 'string') return 'Orta'
  const trimmed = value.trim()
  return priorityValues.includes(trimmed) ? trimmed : 'Orta'
}

const normalizeTimeline = (value: unknown): TimelineEntry[] => {
  if (!Array.isArray(value)) return []
  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const obj = item as Record<string, unknown>
      const at = typeof obj.at === 'string' ? obj.at : null
      const text = typeof obj.text === 'string' ? obj.text : null
      if (!at || !text) return null
      return { at, text }
    })
    .filter((item): item is TimelineEntry => !!item)
}

const createTimelineEntry = (text: string): TimelineEntry => ({
  at: new Date().toISOString(),
  text,
})

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { findUnique: Function } }).afterSalesSupport
    if (!afterSalesDelegate) {
      return NextResponse.json({ error: 'Satış destek modeli hazır değil. Sunucuyu yeniden başlatın.' }, { status: 503 })
    }
    const { id } = await params
    const row = await afterSalesDelegate.findUnique({
      where: { id },
      include: includes,
    })
    if (!row) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json(row)
  } catch (error) {
    console.error('AfterSales detail GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { update: Function; findUnique: Function } }).afterSalesSupport
    if (!afterSalesDelegate) {
      return NextResponse.json({ error: 'Satış destek modeli hazır değil. Sunucuyu yeniden başlatın.' }, { status: 503 })
    }
    const { id } = await params
    const body = await req.json()
    const {
      complaintTitle,
      complaintText,
      complaintPhotos,
      complaintDocuments,
      timelineNote,
      priority,
      status,
      soldAt,
      internalNote,
      ownerId,
      propertyId,
    } = body as Record<string, unknown>

    const current = await afterSalesDelegate.findUnique({
      where: { id },
      select: {
        adminTimeline: true,
      },
    })
    const existingTimeline = normalizeTimeline(current?.adminTimeline)

    const normalizedPriority = typeof priority === 'string' ? normalizePriority(priority) : undefined
    const normalizedPhotos = Array.isArray(complaintPhotos) ? complaintPhotos : undefined
    const normalizedDocuments = Array.isArray(complaintDocuments) ? complaintDocuments : undefined

    const changeLogParts: string[] = []
    if (typeof status === 'string') changeLogParts.push(`Durum: ${status.trim() || 'Açık'}`)
    if (typeof priority === 'string') changeLogParts.push(`Aciliyet: ${normalizedPriority}`)
    if (typeof internalNote === 'string') changeLogParts.push('İç not güncellendi')
    if (Array.isArray(complaintPhotos)) changeLogParts.push(`Fotoğraflar güncellendi (${normalizedPhotos?.length ?? 0})`)
    if (Array.isArray(complaintDocuments)) changeLogParts.push(`Belgeler güncellendi (${normalizedDocuments?.length ?? 0})`)
    if (typeof soldAt === 'string') changeLogParts.push('Satış tarihi güncellendi')
    if (typeof ownerId === 'string') changeLogParts.push('Malik bağlantısı güncellendi')
    if (typeof propertyId === 'string') changeLogParts.push('İlan bağlantısı güncellendi')
    if (typeof complaintTitle === 'string') changeLogParts.push('Başlık güncellendi')
    if (typeof complaintText === 'string') changeLogParts.push('Şikayet metni güncellendi')

    const timelineNoteText = typeof timelineNote === 'string' ? timelineNote.trim() : ''
    const timelineText = changeLogParts.length
      ? `Admin güncellemesi: ${changeLogParts.join(', ')}`
      : timelineNoteText
        ? ''
        : 'Admin tarafından kayıt güncellendi'
    const timelineEntries = [
      ...(timelineText ? [createTimelineEntry(timelineText)] : []),
      ...(timelineNoteText ? [createTimelineEntry(`Admin notu: ${timelineNoteText}`)] : []),
    ]

    const baseData = {
      ...(typeof complaintTitle === 'string' ? { complaintTitle: complaintTitle.trim() } : {}),
      ...(typeof complaintText === 'string' ? { complaintText: complaintText.trim() } : {}),
      ...(typeof status === 'string' ? { status: status.trim() || 'Açık' } : {}),
      ...(typeof soldAt === 'string' ? { soldAt: soldAt.trim() ? new Date(soldAt) : null } : {}),
      ...(typeof internalNote === 'string' ? { internalNote: internalNote.trim() || null } : {}),
      ...(typeof ownerId === 'string' ? { ownerId: ownerId.trim() || null } : {}),
      ...(typeof propertyId === 'string' ? { propertyId: propertyId.trim() || null } : {}),
    }
    const attachmentData = {
      ...(Array.isArray(complaintPhotos) ? { complaintPhotos: normalizedPhotos } : {}),
      ...(Array.isArray(complaintDocuments) ? { complaintDocuments: normalizedDocuments } : {}),
      ...(typeof priority === 'string' ? { priority: normalizedPriority } : {}),
      ...(timelineEntries.length ? { adminTimeline: [...existingTimeline, ...timelineEntries] } : {}),
    }

    let updated: unknown
    try {
      updated = await afterSalesDelegate.update({
        where: { id },
        data: { ...baseData, ...attachmentData },
        include: includes,
      })
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      const hasUnknownAttachmentArg =
        message.includes('Unknown argument `complaintPhotos`') ||
        message.includes('Unknown argument `complaintDocuments`') ||
        message.includes('Unknown argument `priority`') ||
        message.includes('Unknown argument `adminTimeline`')
      if (!hasUnknownAttachmentArg) throw error
      updated = await afterSalesDelegate.update({
        where: { id },
        data: baseData,
        include: includes,
      })
    }

    return NextResponse.json({ success: true, record: updated })
  } catch (error) {
    console.error('AfterSales detail PATCH error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

