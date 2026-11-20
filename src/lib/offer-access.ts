import type { Prisma } from '@prisma/client'
import { allRecords } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { offerAsProperty } from '@/lib/exchange-match'
import type { PropertyLike } from '@/lib/smart-match/types'

type Member = { id: string; role: string; officeId: string; isHeadquarters: boolean; networkAdmin: boolean }

/** Same visibility as the offers list: own office's customers, and advisors only their own. */
export function visibleOfferWhere(member: Member, id: string): Prisma.CustomerPropertyOfferWhereInput {
  return {
    id,
    AND: [{ customer: customerOfficeWhere(member) }, ...(!allRecords(member.role) ? [{ customer: { advisorId: member.id } }] : [])],
  }
}

type OfferRow = {
  id: string
  title: string
  transactionType: string
  propertyType: string
  city: string
  district: string
  neighborhood: string
  price: Prisma.Decimal | number | null
  currency: string
  area: number | null
  rooms: string
  latitude: number | null
  longitude: number | null
}

/** An offered property in the shape the smart-match rules score, map position included. */
export function offerForMatching(o: OfferRow): PropertyLike {
  return {
    ...offerAsProperty({ ...o, price: o.price == null ? null : Number(o.price) }),
    latitude: o.latitude,
    longitude: o.longitude,
  }
}
