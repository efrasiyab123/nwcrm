import { NextRequest, NextResponse } from 'next/server'
import { randomUUID } from 'node:crypto'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { visibleOfferWhere } from '@/lib/offer-access'

/**
 * Everything the listing form needs to turn an offered property into a listing.
 * Offer photos are copied under listing media keys ("db_…"), because the listing form stores bare
 * file names and only "db_" names are served from the database.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const offer = await prisma.customerPropertyOffer.findFirst({
      where: visibleOfferWhere(member, id),
      include: { customer: { select: { id: true, adSoyad: true, telefon: true, email: true } } },
    })
    if (!offer) return NextResponse.json({ error: 'Mülk kaydı bulunamadı' }, { status: 404 })
    if (offer.convertedPropertyId)
      return NextResponse.json({ error: 'Bu mülk zaten ilana çevrildi.', propertyId: offer.convertedPropertyId }, { status: 409 })

    const keys = offer.photos.map((p) => decodeURIComponent(p.split('?')[0].split('/').pop() || '')).filter(Boolean)
    const media = keys.length ? await prisma.storedMedia.findMany({ where: { mediaKey: { in: keys } } }) : []
    const byKey = new Map(media.map((m) => [m.mediaKey, m]))
    const images: string[] = []
    for (const key of keys) {
      const m = byKey.get(key)
      if (!m) continue
      const copyKey = `db_${randomUUID()}.jpg`
      await prisma.storedMedia.create({
        data: { mediaKey: copyKey, originalName: m.originalName, mimeType: m.mimeType, size: m.size, content: m.content },
      })
      images.push(copyKey)
    }

    const notes = [offer.parcel && `Ada/parsel: ${offer.parcel}`, offer.notes && `Sunulan mülk notu: ${offer.notes}`].filter(Boolean).join('\n')
    return NextResponse.json({
      offerId: offer.id,
      images,
      property: {
        id: '',
        title: offer.title,
        description: offer.description || null,
        agentComment: null,
        publishOnWebsite: false,
        zipCode: null,
        type: offer.transactionType === 'RENT' ? 'Kiralik' : 'Satilik',
        propertyType: offer.propertyType,
        status: 'Draft',
        price: offer.price == null ? null : Number(offer.price),
        bedrooms: null,
        bathrooms: null,
        sqftGross: offer.area,
        rooms: offer.rooms || null,
        floor: null,
        buildingAge: null,
        totalFloors: null,
        heating: null,
        facade: null,
        country: 'Türkiye',
        city: offer.city || null,
        district: offer.district || null,
        neighborhood: offer.neighborhood || null,
        address: offer.address || null,
        latitude: offer.latitude,
        longitude: offer.longitude,
        ownerCustomerId: offer.customer.id,
        ownerName: offer.customer.adSoyad,
        ownerPhone: offer.customer.telefon || null,
        ownerEmail: offer.customer.email || null,
        deedStatus: null,
        legalNotes: notes || null,
        commissionRate: null,
        commissionAmount: null,
        financialNote: null,
        currency: offer.currency,
        mainimage: images[0] ?? null,
        promoVideo: null,
        extra: images.length ? { imageUrls: images } : null,
        images: images.map((url, i) => ({ id: `offer-${i}`, url })),
      },
    })
  } catch (e) {
    console.error('Offer listing draft GET', e)
    return NextResponse.json({ error: 'İlan taslağı hazırlanamadı' }, { status: 500 })
  }
}
