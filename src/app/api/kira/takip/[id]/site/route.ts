import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const rec = await prisma.leaseSiteTracking.findUnique({
      where: { leaseTrackingId: id },
      include: { dues: { orderBy: { period: 'desc' } }, documents: { where: { isActiveVersion: true }, orderBy: { versionNumber: 'desc' } } },
    })
    if (!rec) return NextResponse.json(null)
    return NextResponse.json({
      ...rec,
      aylikAidatTutari: rec.aylikAidatTutari != null ? Number(rec.aylikAidatTutari) : null,
      dues: rec.dues.map((d) => ({ ...d, expectedDue: Number(d.expectedDue), paidAmount: Number(d.paidAmount) })),
    })
  } catch (error) {
    console.error('Lease site get error:', error)
    return NextResponse.json({ error: 'Site kaydı alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const tracking = await prisma.leaseTracking.findUnique({ where: { id } })
    if (!tracking) return NextResponse.json({ error: 'Takip kaydı bulunamadı' }, { status: 404 })
    const body = await req.json().catch(() => ({}))
    const payload = {
      siteVarMi: Boolean(body.siteVarMi),
      siteAdi: body.siteAdi ? String(body.siteAdi) : null,
      yoneticiAdi: body.yoneticiAdi ? String(body.yoneticiAdi) : null,
      yoneticiTelefon: body.yoneticiTelefon ? String(body.yoneticiTelefon) : null,
      yonetimEmail: body.yonetimEmail ? String(body.yonetimEmail) : null,
      aidatSorumlusu: body.aidatSorumlusu ? String(body.aidatSorumlusu) : 'TENANT',
      aylikAidatTutari: body.aylikAidatTutari ? Number(body.aylikAidatTutari) : null,
      odemeGunu: body.odemeGunu ? Number(body.odemeGunu) : null,
      gecikmeUyarisi: body.gecikmeUyarisi == null ? true : Boolean(body.gecikmeUyarisi),
    }
    const exists = await prisma.leaseSiteTracking.findUnique({ where: { leaseTrackingId: id } })
    const rec = exists
      ? await prisma.leaseSiteTracking.update({ where: { leaseTrackingId: id }, data: payload })
      : await prisma.leaseSiteTracking.create({ data: { leaseTrackingId: id, ...payload } })
    return NextResponse.json(rec)
  } catch (error) {
    console.error('Lease site patch error:', error)
    return NextResponse.json({ error: 'Site kaydı güncellenemedi' }, { status: 500 })
  }
}
