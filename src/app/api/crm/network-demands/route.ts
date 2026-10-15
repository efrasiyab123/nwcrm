import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { HQ_OFFICE_ID } from '@/lib/office-scope'
import type { TalepItem } from '@/app/(admin)/customers/add/types/talep'

// Other offices' active customer needs, without names, phones or free-text notes.
// The customer reference only lets an office ask the owning office to share the customer.

type Talep = Partial<TalepItem> & { id?: string }
const NEED_FIELDS = ['islemTipi', 'kategori', 'sehir', 'ilce', 'mahalle', 'butceMin', 'butceMax', 'paraBirimi', 'odaMin', 'minM2', 'maxM2', 'aciliyet'] as const

export async function GET(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const p = req.nextUrl.searchParams
  const city = (p.get('sehir') || '').trim().toLocaleLowerCase('tr')
  const type = p.get('islemTipi') || ''
  const category = p.get('kategori') || ''
  const others = await prisma.customer.findMany({
    where: {
      durum: { not: 'Pasif' },
      NOT: member.isHeadquarters ? { OR: [{ officeId: member.officeId }, { officeId: null }] } : { officeId: member.officeId },
      office: { isActive: true },
    },
    select: { id: true, officeId: true, talepler: true, updatedAt: true, officeShares: { where: { officeId: member.officeId }, select: { status: true } } },
    orderBy: { updatedAt: 'desc' },
    take: 2000,
  })
  const offices = new Map((await prisma.office.findMany({ select: { id: true, name: true } })).map((o) => [o.id, o.name]))
  const items = others.flatMap((c) =>
    (Array.isArray(c.talepler) ? (c.talepler as Talep[]) : [])
      .filter((t) => t && t.durum !== 'Pasif')
      .filter((t) => (!city || [t.sehir, t.ilce].some((v) => (v || '').toLocaleLowerCase('tr').includes(city))) && (!type || t.islemTipi === type) && (!category || t.kategori === category))
      .map((t) => ({
        ref: c.id,
        talepId: t.id || '',
        office: offices.get(c.officeId ?? HQ_OFFICE_ID) || 'Merkez',
        need: Object.fromEntries(NEED_FIELDS.map((k) => [k, typeof t[k] === 'string' ? t[k] : ''])),
        takas: !!(t as { takasTeklifId?: string }).takasTeklifId,
        updatedAt: c.updatedAt,
        share: c.officeShares[0]?.status || null,
      })),
  )
  return NextResponse.json({ items: items.slice(0, 500), total: items.length })
}

/** Ask the owning office to share a customer whose need matches our listings. */
export async function POST(req: NextRequest) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const body = (await req.json().catch(() => null)) as { ref?: unknown; talepId?: unknown; note?: unknown } | null
  const ref = typeof body?.ref === 'string' ? body.ref : ''
  const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 1000) : ''
  if (!note) return NextResponse.json({ error: 'Neden istediğinizi kısaca yazın (ör. uygun ilanımız var).' }, { status: 400 })
  const customer = await prisma.customer.findUnique({ where: { id: ref }, select: { id: true, officeId: true } })
  if (!customer) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })
  if ((customer.officeId ?? HQ_OFFICE_ID) === member.officeId) return NextResponse.json({ error: 'Bu müşteri zaten sizin ofisinizde' }, { status: 400 })
  const existing = await prisma.customerOfficeShare.findUnique({ where: { customerId_officeId: { customerId: ref, officeId: member.officeId } } })
  if (existing?.status === 'APPROVED') return NextResponse.json({ error: 'Bu müşteri sizinle zaten paylaşıldı' }, { status: 409 })
  if (existing?.status === 'PENDING') return NextResponse.json({ error: 'İsteğiniz zaten onay bekliyor' }, { status: 409 })
  const share = await prisma.customerOfficeShare.upsert({
    where: { customerId_officeId: { customerId: ref, officeId: member.officeId } },
    create: { customerId: ref, officeId: member.officeId, talepId: typeof body?.talepId === 'string' ? body.talepId : '', note, requestedById: member.id },
    update: { status: 'PENDING', note, requestedById: member.id, decidedById: null, decidedAt: null, talepId: typeof body?.talepId === 'string' ? body.talepId : '' },
    select: { id: true, status: true },
  })
  await prisma.personnelActionLog.create({
    data: { userId: member.id, action: 'CUSTOMER_SHARE_REQUESTED', entityType: 'CUSTOMER', entityId: ref, payload: { officeId: member.officeId, shareId: share.id } },
  })
  return NextResponse.json({ share }, { status: 201 })
}
