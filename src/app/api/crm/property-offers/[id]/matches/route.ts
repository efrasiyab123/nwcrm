import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { findCustomersForProperty } from '@/lib/property-customer-matches'
import { offerForMatching, visibleOfferWhere } from '@/lib/offer-access'

/** Customers looking for something like the property a customer offered us ("alıcısı hazır mı?"). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const { id } = await params
    const offer = await prisma.customerPropertyOffer.findFirst({ where: visibleOfferWhere(member, id) })
    if (!offer) return NextResponse.json({ error: 'Mülk kaydı bulunamadı' }, { status: 404 })
    const result = await findCustomersForProperty(member, offerForMatching(offer), { excludeCustomerId: offer.customerId })
    return NextResponse.json({ offer: { id: offer.id, title: offer.title }, ...result })
  } catch (e) {
    console.error('Offer matches GET', e)
    return NextResponse.json({ error: 'Eşleşmeler yüklenemedi' }, { status: 500 })
  }
}
