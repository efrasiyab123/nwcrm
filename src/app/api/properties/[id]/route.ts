import { maskForeignListing } from '@/lib/office-scope'
import { withCustomerOffice } from '@/lib/office-scope'
import { currentAccess, canChangeProperty } from '@/lib/access-control'
import { NextRequest, NextResponse } from 'next/server'
import { canonicalListingKind, canonicalPropertyType, roomCount } from '@/lib/property-taxonomy'
import { prisma } from '@/lib/db'
import { propertyVideo } from '@/lib/property-media'
import { logPersonnelAction } from '@/lib/personnel-action-log'

function normalizeUploadRef(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const raw = value.trim()
  if (!raw) return null
  const noQuery = raw.split('?')[0].split('#')[0]
  const fileName = noQuery.split('/').pop()
  return fileName || null
}


/** Uploaded listing documents: only files stored by this application are accepted. */
function listingDocuments(value: unknown): { title: string; url: string }[] | undefined {
  if (!Array.isArray(value)) return undefined
  return value
    .filter((d): d is { title: unknown; url: unknown } => !!d && typeof d === 'object')
    .map((d) => ({ title: String(d.title || 'Belge').slice(0, 200), url: String(d.url || '') }))
    .filter((d) => /^\/api\/media\/[A-Za-z0-9_.%-]+$/.test(d.url) || /^\/uploads\/[A-Za-z0-9_.%-]+$/.test(d.url))
    .slice(0, 30)
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const viewer = await currentAccess(req)
    if (!viewer) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const property = await prisma.property.findUnique({
      where: { id },
      include: { images: true, documents: true, features: true },
    })
    if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
    return NextResponse.json(maskForeignListing(viewer, property))
  } catch (error) {
    console.error('Get property error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const body = await req.json()
    const existing = await prisma.property.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
    if (!canChangeProperty(member, existing)) return NextResponse.json({ error: 'İlanı yalnızca yükleyen kişi veya yönetici değiştirebilir' }, { status: 403 })

    const {
      name,
      description,
      agentComment,
      publishOnWebsite,
      zipCode,
      propertyType,
      type,
      status,
      price,
      bedrooms,
      bathrooms,
      sqftGross,
      sqftNet,
      rooms,
      floor,
      buildingAge,
      totalFloors,
      heating,
      facade,
      country,
      city,
      district,
      neighborhood,
      address,
      latitude,
      longitude,
      ownerName,
      ownerPhone,
      ownerEmail,
      deedStatus,
      legalNotes,
      commissionRate,
      commissionAmount,
      financialNote,
      currency,
      coverPhotoName,
      imageUrls,
      promoVideo,
      extra,
    } = body as Record<string, unknown>

    const normalizedUrls = Array.isArray(imageUrls) ? imageUrls.map(normalizeUploadRef).filter((u): u is string => Boolean(u)) : undefined
    const normalizedCover = normalizeUploadRef(coverPhotoName)
    let normalizedPromoVideo: string | null
    try {
      normalizedPromoVideo = propertyVideo(promoVideo)?.ref || null
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Geçersiz video' }, { status: 400 })
    }
    const ownerCustomerId = typeof body.ownerCustomerId === 'string' && body.ownerCustomerId.trim() ? body.ownerCustomerId.trim() : null
    if (ownerCustomerId) {
      const member = await currentAccess(req)
      if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
      const owner = await prisma.customer.findFirst({
        where: withCustomerOffice(member, { id: ownerCustomerId }),
        select: { id: true },
      })
      if (!owner) return NextResponse.json({ error: 'Mülk sahibi bulunamadı veya erişim yetkiniz yok' }, { status: 403 })
    }
    const resolvedMainImage =
      normalizedCover && (normalizedUrls ? normalizedUrls.includes(normalizedCover) : true) ? normalizedCover : (normalizedUrls?.[0] ?? null)

    const shouldSyncImageList = imageUrls !== undefined && Array.isArray(imageUrls)
    const existingExtraPlain =
      existing.extra && typeof existing.extra === 'object' && !Array.isArray(existing.extra) ? { ...(existing.extra as Record<string, unknown>) } : {}
    const bodyExtraPlain =
      extra !== undefined && typeof extra === 'object' && !Array.isArray(extra) ? { ...(extra as Record<string, unknown>) } : null

    const mergedExtraForDb =
      bodyExtraPlain != null
        ? ({ ...bodyExtraPlain, ...(shouldSyncImageList ? { imageUrls: normalizedUrls ?? [] } : {}) } as object)
        : shouldSyncImageList
          ? ({ ...existingExtraPlain, imageUrls: normalizedUrls ?? [] } as object)
          : undefined

    if ((status === 'Sold' && existing.status !== 'Sold') || (existing.status === 'Sold' && status && status !== 'Sold'))
      return NextResponse.json({ error: 'Satış durumu Satış merkezinden yönetilir' }, { status: 409 })
    const property = await prisma.$transaction(async (tx) => {
      const saved = await tx.property.update({
        where: { id },
        data: {
          ...(name != null && { title: String(name) }),
          ...(description !== undefined && { description: description ? String(description) : null }),
          ...(agentComment !== undefined && { agentComment: agentComment ? String(agentComment) : null }),
          ...(publishOnWebsite !== undefined && { publishOnWebsite: publishOnWebsite === true }),
          ...(zipCode !== undefined && { zipCode: zipCode ? String(zipCode) : null }),
          ...(type !== undefined && { type: type ? canonicalListingKind(String(type)) : existing.type }),
          ...(propertyType !== undefined && { propertyType: propertyType ? canonicalPropertyType(String(propertyType)) : existing.propertyType }),
          ...(status !== undefined && { status: status ? String(status) : existing.status }),
          ...(price !== undefined && { price: price != null ? Number(price) : null }),
          ...(bedrooms !== undefined && { bedrooms: bedrooms != null ? Number(bedrooms) : typeof rooms === 'string' ? roomCount(rooms) : null }),
          ...(rooms !== undefined && { rooms: typeof rooms === 'string' && rooms.trim() ? rooms.trim() : null }),
          ...(sqftNet !== undefined && { sqftNet: sqftNet != null && sqftNet !== '' ? Number(sqftNet) : null }),
          ...(bathrooms !== undefined && { bathrooms: bathrooms != null ? Number(bathrooms) : null }),
          ...(sqftGross !== undefined && { sqftGross: sqftGross != null ? Number(sqftGross) : null }),
          ...(floor !== undefined && { floor: floor != null ? Number(floor) : null }),
          ...(buildingAge !== undefined && { buildingAge: buildingAge != null ? Number(buildingAge) : null }),
          ...(totalFloors !== undefined && { totalFloors: totalFloors != null ? Number(totalFloors) : null }),
          ...(heating !== undefined && { heating: heating ? String(heating) : null }),
          ...(facade !== undefined && { facade: facade ? String(facade) : null }),
          ...(country !== undefined && { country: country ? String(country) : null }),
          ...(city !== undefined && { city: city ? String(city) : null }),
          ...(district !== undefined && { district: district ? String(district) : null }),
          ...(neighborhood !== undefined && { neighborhood: neighborhood ? String(neighborhood) : null }),
          ...(address !== undefined && { address: address ? String(address) : null }),
          ...(latitude !== undefined && { latitude: latitude != null ? Number(latitude) : null }),
          ...(longitude !== undefined && { longitude: longitude != null ? Number(longitude) : null }),
          ...(body.ownerCustomerId !== undefined && { ownerCustomerId }),
          ...(ownerName !== undefined && { ownerName: ownerName ? String(ownerName) : null }),
          ...(ownerPhone !== undefined && { ownerPhone: ownerPhone ? String(ownerPhone) : null }),
          ...(ownerEmail !== undefined && { ownerEmail: ownerEmail ? String(ownerEmail) : null }),
          ...(deedStatus !== undefined && { deedStatus: deedStatus ? String(deedStatus) : null }),
          ...(legalNotes !== undefined && { legalNotes: legalNotes ? String(legalNotes) : null }),
          ...(commissionRate !== undefined && { commissionRate: commissionRate != null ? Number(commissionRate) : null }),
          ...(commissionAmount !== undefined && { commissionAmount: commissionAmount != null ? Number(commissionAmount) : null }),
          ...(financialNote !== undefined && { financialNote: financialNote ? String(financialNote) : null }),
          ...(currency !== undefined && { currency: currency ? String(currency) : existing.currency }),
          ...((coverPhotoName !== undefined || normalizedUrls !== undefined) && { mainimage: resolvedMainImage }),
          ...(promoVideo !== undefined && { promoVideo: normalizedPromoVideo }),
          ...(mergedExtraForDb !== undefined && { extra: mergedExtraForDb }),
        },
      })

      if (imageUrls !== undefined && Array.isArray(imageUrls)) {
        await tx.propertyImage.deleteMany({ where: { propertyId: id } })
        if (normalizedUrls && normalizedUrls.length > 0) {
          await tx.propertyImage.createMany({
            data: normalizedUrls.map((url) => ({ propertyId: id, url })),
          })
        }
      }

      if (ownerCustomerId) await tx.customer.updateMany({ where: { id: ownerCustomerId, NOT: { roles: { has: 'OWNER' } } }, data: { roles: { push: 'OWNER' } } })
      const documents = listingDocuments(body.documents)
      if (documents) {
        await tx.propertyDocument.deleteMany({ where: { propertyId: id } })
        if (documents.length) await tx.propertyDocument.createMany({ data: documents.map((d) => ({ ...d, propertyId: id })) })
      }

      return saved
    })

    const updated = await prisma.property.findUnique({
      where: { id },
      include: { images: true, documents: true, features: true },
    })
    await logPersonnelAction(req, {
      action: 'PROPERTY_UPDATED',
      entityType: 'PROPERTY',
      entityId: id,
      entityLabel: updated?.title || property.title,
      payload: { status: updated?.status || property.status },
    })
    return NextResponse.json(updated ?? property)
  } catch (error) {
    console.error('Update property error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const existing = await prisma.property.findUnique({ where: { id }, select: { uploadedById: true } })
    if (!existing) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
    if (!canChangeProperty(member, existing, 'sil')) return NextResponse.json({ error: 'İlanı yalnızca yükleyen kişi veya yönetici silebilir' }, { status: 403 })
    const updated = await prisma.property.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: 'Deleted',
      },
    })
    await logPersonnelAction(req, {
      action: 'PROPERTY_SOFT_DELETED',
      entityType: 'PROPERTY',
      entityId: id,
      entityLabel: updated.title,
      payload: { status: 'Deleted' },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete property error:', error)
    return NextResponse.json({ error: 'İlan silinemedi' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as {
      action?: string
      archiveReason?: 'SOLD' | 'OWNER_WITHDREW' | 'SOLD_BY_OTHER'
      archiveNote?: string
      soldTo?: string
      soldToCustomerId?: string
      contractUrl?: string
      contractOriginalName?: string
    }

    const target = await prisma.property.findUnique({ where: { id }, select: { uploadedById: true } })
    if (!target) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
    if (!canChangeProperty(member, target, body.action === 'hard_delete' ? 'sil' : 'duzenle'))
      return NextResponse.json({ error: 'İlanı yalnızca yükleyen kişi veya yönetici değiştirebilir' }, { status: 403 })

    if (body.action === 'restore_from_archive') {
      if (await prisma.crmDeal.count({ where: { propertyId: id, stage: 'WON' } }))
        return NextResponse.json({ error: 'Satış kaydı olan mülk arşivden açılamaz' }, { status: 409 })
      const restored = await prisma.property.update({
        where: { id },
        data: { deletedAt: null, status: 'Active' },
      })
      await logPersonnelAction(req, {
        action: 'PROPERTY_RESTORED',
        entityType: 'PROPERTY',
        entityId: id,
        entityLabel: restored.title,
      })
      return NextResponse.json({ success: true, property: restored })
    }

    if (body.action === 'hard_delete') {
      const existing = await prisma.property.findUnique({ where: { id }, select: { id: true, title: true } })
      await prisma.$transaction(async (tx) => {
        await tx.propertyImage.deleteMany({ where: { propertyId: id } })
        await tx.propertyDocument.deleteMany({ where: { propertyId: id } })
        await tx.propertyFeature.deleteMany({ where: { propertyId: id } })
        await tx.property.delete({ where: { id } })
      })
      await logPersonnelAction(req, {
        action: 'PROPERTY_HARD_DELETED',
        entityType: 'PROPERTY',
        entityId: id,
        entityLabel: existing?.title || id,
      })
      return NextResponse.json({ success: true })
    }

    if (body.action !== 'mark_sold') {
      return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
    }

    const archiveReason = body.archiveReason || 'SOLD'
    if (archiveReason === 'SOLD') return NextResponse.json({ error: 'Satış ve komisyonu Satış merkezi üzerinden tamamlayın' }, { status: 409 })
    const soldTo = (body.soldTo || '').trim()
    const reasonLabels: Record<string, string> = {
      SOLD: 'Satıldı',
      OWNER_WITHDREW: 'Satmaktan vazgeçti',
      SOLD_BY_OTHER: 'Başkası sattı',
    }

    const existing = await prisma.property.findUnique({ where: { id }, select: { extra: true } })
    if (!existing) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })

    const existingExtra =
      existing.extra && typeof existing.extra === 'object' && !Array.isArray(existing.extra) ? (existing.extra as Record<string, unknown>) : {}

    const updated = await prisma.$transaction(async (tx) => {
      const property = await tx.property.update({
        where: { id },
        data: {
          status: 'Archived',
          deletedAt: new Date(),
          extra: {
            ...existingExtra,
            soldTo: soldTo || null,
            soldToCustomerId: body.soldToCustomerId || null,
            archiveReason,
            archiveReasonLabel: reasonLabels[archiveReason] || reasonLabels.SOLD,
            archiveNote: (body.archiveNote || '').trim() || null,
            soldAt: new Date().toISOString(),
          },
        },
      })

      const contractUrl = (body.contractUrl || '').trim()
      if (contractUrl) {
        await tx.propertyDocument.create({
          data: {
            propertyId: id,
            title: 'Satış Sözleşmesi',
            description: body.contractOriginalName || 'Satışta eklenen sözleşme',
            url: contractUrl,
          },
        })
      }

      return property
    })

    await logPersonnelAction(req, {
      action: 'PROPERTY_ARCHIVED',
      entityType: 'PROPERTY',
      entityId: id,
      entityLabel: updated.title,
      payload: { archiveReason, soldTo: soldTo || null },
    })

    return NextResponse.json({ success: true, property: updated })
  } catch (error) {
    console.error('Patch property error:', error)
    const message = error instanceof Error ? error.message : ''
    if (message.toLowerCase().includes('foreign key')) {
      return NextResponse.json(
        { error: 'Bu ilan baska kayitlarla iliskili oldugu icin kalici silinemez. Once bagli kayitlari temizleyin.' },
        { status: 400 },
      )
    }
    return NextResponse.json({ error: 'İşlem başarısız oldu' }, { status: 500 })
  }
}
