import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'REQUESTED', 'DOCS_PENDING', 'SUBMITTED', 'IN_PROGRESS', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED'] as const
const ISLEM_TURU_LIST = ['CINS_TASHIHI', 'KAT_IRTIFAKI', 'KAT_MULKIYETI', 'IFRAZ', 'TEVHID', 'BAGIMSIZ_BOLUM', 'IMAR_DURUMU', 'ADRES_GUNCELLEME', 'DIGER'] as const

/** Liste: propertyId, status, islemTuru, q, sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const islemTuru = searchParams.get('islemTuru')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'created_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (islemTuru && ISLEM_TURU_LIST.includes(islemTuru as (typeof ISLEM_TURU_LIST)[number])) where.islemTuru = islemTuru
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { notes: { contains: q, mode: 'insensitive' } },
        { dosyaNo: { contains: q, mode: 'insensitive' } },
        { kurum: { contains: q, mode: 'insensitive' } },
      ]
    }

    type Order = { basvuruTarihi?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; sonucTarihi?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ createdAt: 'desc' }]
    if (sort === 'basvuru_desc') orderBy = [{ basvuruTarihi: 'desc' }]
    else if (sort === 'basvuru_asc') orderBy = [{ basvuruTarihi: 'asc' }]
    else if (sort === 'created_desc') orderBy = [{ createdAt: 'desc' }]
    else if (sort === 'sonuc_desc') orderBy = [{ sonucTarihi: 'desc' }]

    const list = await prisma.propertyAttributeChange.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, address: true, city: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
        expenses: { select: { id: true, tutar: true, currency: true } },
      },
    })

    const serialized = list.map((r) => ({
      ...r,
      totalExpense: r.expenses.reduce((sum, e) => sum + Number(e.tutar), 0),
      hasDocument: r.documents.length > 0,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Nitelik degisiklik list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

/** Yeni nitelik değişikliği */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      islemTuru,
      status,
      basvuruTarihi,
      hedefTamamlanmaTarihi,
      sonucTarihi,
      assignedUserId,
      notes,
      eskiNitelik,
      yeniNitelik,
      degisenAlanlar,
      kurum,
      dosyaNo,
      islemYapanKisi,
      takipLinki,
    } = body as Record<string, unknown>

    if (!propertyId) return NextResponse.json({ error: 'Taşınmaz zorunludur' }, { status: 400 })
    const tur = islemTuru && ISLEM_TURU_LIST.includes(islemTuru as (typeof ISLEM_TURU_LIST)[number]) ? islemTuru : 'DIGER'
    const stat = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'DRAFT'

    const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })

    const created = await prisma.propertyAttributeChange.create({
      data: {
        propertyId: String(propertyId),
        islemTuru: String(tur),
        status: String(stat),
        basvuruTarihi: basvuruTarihi ? new Date(String(basvuruTarihi)) : null,
        hedefTamamlanmaTarihi: hedefTamamlanmaTarihi ? new Date(String(hedefTamamlanmaTarihi)) : null,
        sonucTarihi: sonucTarihi ? new Date(String(sonucTarihi)) : null,
        assignedUserId: assignedUserId ? String(assignedUserId) : null,
        notes: notes ? String(notes) : null,
        eskiNitelik: eskiNitelik != null ? String(eskiNitelik) : null,
        yeniNitelik: yeniNitelik != null ? String(yeniNitelik) : null,
        degisenAlanlar: Array.isArray(degisenAlanlar) ? degisenAlanlar : Prisma.DbNull,
        kurum: kurum ? String(kurum) : null,
        dosyaNo: dosyaNo ? String(dosyaNo) : null,
        islemYapanKisi: islemYapanKisi ? String(islemYapanKisi) : null,
        takipLinki: takipLinki ? String(takipLinki) : null,
      },
      include: {
        property: { select: { id: true, title: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Nitelik degisiklik create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
