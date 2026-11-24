import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'

// Access is enforced by proxy.ts as ruhsat.insaat.<action>.

const STATUSES = ['HAZIRLIK', 'BASVURU', 'EKSIK', 'ONAYLANDI', 'INSAATTA', 'ISKAN', 'TAMAMLANDI', 'IPTAL']

const text = (v: unknown) => {
  const s = typeof v === 'string' ? v.trim() : ''
  return s ? s : null
}
const int = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isInteger(n) && n >= 0 ? n : null
}
const decimal = (v: unknown) => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(String(v).replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : null
}
const date = (v: unknown) => {
  if (typeof v !== 'string' || !v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const q = (searchParams.get('q') || '').trim()
    const status = (searchParams.get('status') || '').trim()

    const where: Record<string, unknown> = {}
    if (q) {
      where.OR = ['name', 'city', 'district', 'neighborhood', 'block', 'parcel', 'ownerName', 'contractorName', 'permitNo'].map((f) => ({
        [f]: { contains: q, mode: 'insensitive' },
      }))
    }
    if (STATUSES.includes(status)) where.status = status

    const rows = await prisma.buildingProject.findMany({ where, orderBy: [{ updatedAt: 'desc' }], take: 500 })
    return NextResponse.json({
      list: rows.map((r) => ({ ...r, constructionArea: r.constructionArea === null ? null : Number(r.constructionArea) })),
      total: rows.length,
    })
  } catch (error) {
    console.error('Building project list error:', error)
    return NextResponse.json({ error: 'İnşaat listesi alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await currentAccess(req)
    const body = await req.json().catch(() => ({}))
    const name = text(body?.name)
    if (!name) return NextResponse.json({ error: 'İnşaat adı zorunlu' }, { status: 400 })
    const status = STATUSES.includes(body?.status) ? body.status : 'HAZIRLIK'

    const created = await prisma.buildingProject.create({
      data: {
        name,
        city: text(body.city),
        district: text(body.district),
        neighborhood: text(body.neighborhood),
        block: text(body.block),
        parcel: text(body.parcel),
        address: text(body.address),
        municipality: text(body.municipality),
        ownerName: text(body.ownerName),
        contractorName: text(body.contractorName),
        inspectionFirm: text(body.inspectionFirm),
        buildingClass: text(body.buildingClass),
        floorCount: int(body.floorCount),
        unitCount: int(body.unitCount),
        constructionArea: decimal(body.constructionArea),
        permitNo: text(body.permitNo),
        applicationDate: date(body.applicationDate),
        permitDate: date(body.permitDate),
        status,
        note: text(body.note),
        createdById: actor?.id ?? null,
      },
    })
    return NextResponse.json({ ...created, constructionArea: created.constructionArea === null ? null : Number(created.constructionArea) }, { status: 201 })
  } catch (error) {
    console.error('Building project create error:', error)
    return NextResponse.json({ error: 'İnşaat kaydı oluşturulamadı' }, { status: 500 })
  }
}
