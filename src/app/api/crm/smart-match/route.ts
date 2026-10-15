import { currentAccess, allRecords } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import { getSmartMatchDelegate } from '@/lib/smart-match/delegate'

export async function GET(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: "Oturum gerekli" }, { status: 401 })
    const { searchParams } = new URL(req.url)
    const minScore = Number(searchParams.get('minScore') || '50')
    const status = searchParams.get('status')

    const smartMatch = getSmartMatchDelegate()
    const items = await smartMatch.findMany({
      where: {
        AND: [{ customer: customerOfficeWhere(actor) }, ...(!allRecords(actor.role) ? [{ customer: { advisorId: actor.id } }] : [])],
        property: { deletedAt: null, status: { in: ["Active", "Aktif"] } },
        score: { gte: Number.isFinite(minScore) ? minScore : 50 },
        ...(status ? { status } : {}),
      },
      include: {
        customer: {
          select: { id: true, adSoyad: true, telefon: true, email: true, talepler: true },
        },
        property: {
          select: {
            id: true,
            title: true,
            type: true,
            propertyType: true,
            city: true,
            district: true,
            neighborhood: true,
            price: true,
            currency: true,
            status: true,
            mainimage: true,
          },
        },
      },
      orderBy: [{ score: 'desc' }, { updatedAt: 'desc' }],
      take: 500,
    })

    return NextResponse.json(items)
  } catch (error) {
    console.error('SmartMatch list error:', error)
    if (error instanceof Error && error.message === 'SMART_MATCH_NOT_READY') {
      return NextResponse.json([])
    }
    return NextResponse.json({ error: 'Eslesmeler getirilemedi' }, { status: 500 })
  }
}
