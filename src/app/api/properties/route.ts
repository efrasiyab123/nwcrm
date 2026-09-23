import { currentAccess, allRecords } from '@/lib/access-control'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { NextRequest, NextResponse } from 'next/server'
import type { Prisma } from '@prisma/client'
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

export async function GET(req: NextRequest) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const list = await prisma.property.findMany({
      where: { deletedAt: null, ...(!allRecords(member.role) ? { OR: [{ portfolioAdvisorId: member.id }, { uploadedById: member.id }] } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('List properties error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await crmCurrentMember(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = await req.json()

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
    } = body as Record<string, any>

    if (!name) {
      return NextResponse.json({ error: 'Title (name) is required' }, { status: 400 })
    }

    const urls = Array.isArray(imageUrls) ? imageUrls.map(normalizeUploadRef).filter((u): u is string => Boolean(u)) : []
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
        where: { id: ownerCustomerId, ...(!allRecords(member.role) ? { advisorId: member.id } : {}) },
        select: { id: true },
      })
      if (!owner) return NextResponse.json({ error: 'Mülk sahibi bulunamadı veya erişim yetkiniz yok' }, { status: 403 })
    }
    const mainImage = normalizedCover && urls.includes(normalizedCover) ? normalizedCover : (urls[0] ?? null)

    const extraInput = extra && typeof extra === 'object' && !Array.isArray(extra) ? { ...(extra as Record<string, unknown>) } : {}
    const mergedExtra =
      Object.keys(extraInput).length > 0 || urls.length > 0 ? ({ ...extraInput, ...(urls.length > 0 ? { imageUrls: urls } : {}) } as object) : null

    const property = await prisma.$transaction(async (tx) => {
      const created = await tx.property.create({
        data: {
          uploadedById: actor.id,
          portfolioAdvisorId: actor.id,
          title: name,
          description: description ?? null,
          agentComment: agentComment ? String(agentComment) : null,
          publishOnWebsite: publishOnWebsite === false ? false : true,
          zipCode: zipCode ?? null,
          type: type ?? 'Sale',
          propertyType: propertyType ?? 'Daire',
          status: status ?? 'Active',
          price: typeof price === 'number' ? price : price ? Number(price) : null,
          bedrooms: typeof bedrooms === 'number' ? bedrooms : bedrooms ? Number(bedrooms) : null,
          bathrooms: typeof bathrooms === 'number' ? bathrooms : bathrooms ? Number(bathrooms) : null,
          sqftGross: typeof sqftGross === 'number' ? sqftGross : sqftGross ? Number(sqftGross) : null,
          floor: typeof floor === 'number' ? floor : floor ? Number(floor) : null,
          buildingAge: typeof buildingAge === 'number' ? buildingAge : buildingAge ? Number(buildingAge) : null,
          totalFloors: typeof totalFloors === 'number' ? totalFloors : totalFloors ? Number(totalFloors) : null,
          heating: heating ?? null,
          facade: facade ?? null,
          country: country ?? null,
          city: city ?? null,
          district: district ?? null,
          neighborhood: neighborhood ?? null,
          address: address ?? null,
          latitude: typeof latitude === 'number' ? latitude : latitude ? Number(latitude) : null,
          longitude: typeof longitude === 'number' ? longitude : longitude ? Number(longitude) : null,
          ownerCustomerId,
          ownerName: ownerName ?? null,
          ownerPhone: ownerPhone ?? null,
          ownerEmail: ownerEmail ?? null,
          deedStatus: deedStatus ?? null,
          legalNotes: legalNotes ?? null,
          commissionRate: typeof commissionRate === 'number' ? commissionRate : commissionRate ? Number(commissionRate) : null,
          commissionAmount: typeof commissionAmount === 'number' ? commissionAmount : commissionAmount ? Number(commissionAmount) : null,
          financialNote: financialNote ?? null,
          currency: currency ?? 'USD',
          mainimage: mainImage,
          promoVideo: normalizedPromoVideo,
          extra: mergedExtra === null ? undefined : (mergedExtra as Prisma.InputJsonValue),
        },
      })
      if (urls.length > 0) {
        await tx.propertyImage.createMany({
          data: urls.map((url: string) => ({ propertyId: created.id, url })),
        })
      }
      return created
    })

    await logPersonnelAction(req, {
      action: 'PROPERTY_CREATED',
      entityType: 'PROPERTY',
      entityId: property.id,
      entityLabel: property.title,
      payload: { city: property.city, district: property.district, type: property.type, status: property.status },
    })

    return NextResponse.json({ success: true, property }, { status: 201 })
  } catch (error) {
    console.error('Create property error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
