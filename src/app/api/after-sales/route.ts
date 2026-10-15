import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'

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

const priorityValues = ['Düşük', 'Orta', 'Yüksek', 'Acil']

const normalizePriority = (value: unknown): string => {
  if (typeof value !== 'string') return 'Orta'
  const trimmed = value.trim()
  return priorityValues.includes(trimmed) ? trimmed : 'Orta'
}

const createTimelineEntry = (text: string) => ({
  at: new Date().toISOString(),
  text,
})

export async function GET(req: NextRequest) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { findMany: Function } }).afterSalesSupport
    if (!afterSalesDelegate) {
      return NextResponse.json([])
    }
    const rows = await afterSalesDelegate.findMany({
      where: { customer: customerOfficeWhere(member) },
      orderBy: { createdAt: 'desc' },
      take: 500,
      include: includes,
    })
    return NextResponse.json(rows)
  } catch (error) {
    console.error('AfterSales GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const afterSalesDelegate = (prisma as unknown as { afterSalesSupport?: { create: Function } }).afterSalesSupport
    if (!afterSalesDelegate) {
      return NextResponse.json({ error: 'Satış destek modeli hazır değil. Sunucuyu yeniden başlatın.' }, { status: 503 })
    }

    const body = await req.json()
    const {
      customerId,
      ownerId,
      propertyId,
      complaintTitle,
      complaintText,
      complaintPhotos,
      complaintDocuments,
      priority,
      status,
      soldAt,
      internalNote,
    } = body as Record<string, unknown>

    if (!customerId || typeof customerId !== 'string') {
      return NextResponse.json({ error: 'Müşteri seçimi zorunlu' }, { status: 400 })
    }
    if (!complaintTitle || typeof complaintTitle !== 'string' || !complaintTitle.trim()) {
      return NextResponse.json({ error: 'Şikayet başlığı zorunlu' }, { status: 400 })
    }
    if (!complaintText || typeof complaintText !== 'string' || !complaintText.trim()) {
      return NextResponse.json({ error: 'Şikayet metni zorunlu' }, { status: 400 })
    }

    const baseData: Record<string, unknown> = {
      customerId: customerId.trim(),
      ownerId: typeof ownerId === 'string' && ownerId.trim() ? ownerId.trim() : null,
      propertyId: typeof propertyId === 'string' && propertyId.trim() ? propertyId.trim() : null,
      complaintTitle: complaintTitle.trim(),
      complaintText: complaintText.trim(),
      status: typeof status === 'string' && status.trim() ? status.trim() : 'Açık',
      soldAt: typeof soldAt === 'string' && soldAt.trim() ? new Date(soldAt) : null,
      internalNote: typeof internalNote === 'string' ? internalNote.trim() || null : null,
    }
    const normalizedPriority = normalizePriority(priority)
    const photoList = Array.isArray(complaintPhotos) ? complaintPhotos : []
    const documentList = Array.isArray(complaintDocuments) ? complaintDocuments : []
    const createdStatus = typeof status === 'string' && status.trim() ? status.trim() : 'Açık'
    const timeline = [
      createTimelineEntry(`Şikayet oluşturuldu (Durum: ${createdStatus}, Aciliyet: ${normalizedPriority})`),
      ...(photoList.length ? [createTimelineEntry(`Fotoğraf eklendi (${photoList.length})`)] : []),
      ...(documentList.length ? [createTimelineEntry(`Belge eklendi (${documentList.length})`)] : []),
    ]

    const attachmentData = {
      complaintPhotos: photoList.length ? photoList : null,
      complaintDocuments: documentList.length ? documentList : null,
      priority: normalizedPriority,
      adminTimeline: timeline,
    }

    let record: unknown
    try {
      record = await afterSalesDelegate.create({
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
      record = await afterSalesDelegate.create({
        data: baseData,
        include: includes,
      })
    }

    return NextResponse.json({ success: true, record }, { status: 201 })
  } catch (error) {
    console.error('AfterSales POST error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}

