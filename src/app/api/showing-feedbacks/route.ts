import type { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { serializeShowingFeedback, showingFeedbackOfficeWhere, showingFeedbackSelect } from '@/lib/showing-feedback'

/** Tüm gösterim değerlendirmeleri: ?q= (müşteri, telefon, ilan, yorum) &offer=1 (yalnızca teklif verilenler). */
export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  const q = (req.nextUrl.searchParams.get('q') || '').trim().slice(0, 100)
  const onlyOffers = req.nextUrl.searchParams.get('offer') === '1'
  const and: Prisma.ShowingFeedbackWhereInput[] = [showingFeedbackOfficeWhere(member)]
  if (q)
    and.push({
      OR: [
        { visitorName: { contains: q, mode: 'insensitive' } },
        { visitorPhone: { contains: q } },
        { comments: { contains: q, mode: 'insensitive' } },
        { weaknesses: { contains: q, mode: 'insensitive' } },
        { property: { title: { contains: q, mode: 'insensitive' } } },
      ],
    })
  if (onlyOffers) and.push({ offerPrice: { not: null } })
  const rows = await prisma.showingFeedback.findMany({
    where: { AND: and },
    orderBy: [{ showingDate: 'desc' }, { createdAt: 'desc' }],
    take: 500,
    select: showingFeedbackSelect,
  })
  return NextResponse.json({ items: rows.map(serializeShowingFeedback) })
}
