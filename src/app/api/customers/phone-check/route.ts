import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { findCustomerByPhone } from '@/lib/customer-phone'

/**
 * Live duplicate check while a phone number is typed into a customer form.
 * Saving is already blocked for duplicates; this lets the advisor open the existing card instead.
 * A customer of another office is only reported as existing, without name or details.
 */
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const phone = (req.nextUrl.searchParams.get('phone') || '').slice(0, 40)
  const exceptId = req.nextUrl.searchParams.get('exceptId') || undefined
  const found = await findCustomerByPhone(prisma, phone, exceptId)
  if (!found) return NextResponse.json({ match: null })
  const visible = await prisma.customer.findFirst({
    where: withCustomerOffice(member, { id: found.id }),
    select: {
      id: true,
      adSoyad: true,
      telefon: true,
      email: true,
      tip: true,
      roles: true,
      talepler: true,
      _count: { select: { ownedProperties: true, propertyOffers: true } },
    },
  })
  if (!visible) return NextResponse.json({ match: { visible: false } })
  return NextResponse.json({
    match: {
      visible: true,
      id: visible.id,
      adSoyad: visible.adSoyad,
      telefon: visible.telefon,
      email: visible.email,
      isOwner: visible.roles.includes('OWNER') || visible.tip === 'Malik' || visible._count.ownedProperties > 0 || visible._count.propertyOffers > 0,
      talepCount: Array.isArray(visible.talepler) ? visible.talepler.length : 0,
    },
  })
}
