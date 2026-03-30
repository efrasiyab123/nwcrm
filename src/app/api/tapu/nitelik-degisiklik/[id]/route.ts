import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'REQUESTED', 'DOCS_PENDING', 'SUBMITTED', 'IN_PROGRESS', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED'] as const
const ISLEM_TURU_LIST = ['CINS_TASHIHI', 'KAT_IRTIFAKI', 'KAT_MULKIYETI', 'IFRAZ', 'TEVHID', 'BAGIMSIZ_BOLUM', 'IMAR_DURUMU', 'ADRES_GUNCELLEME', 'DIGER'] as const

/** Tek kayıt detayı */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.propertyAttributeChange.findUnique({
      where: { id },
      include: {
        property: true,
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { orderBy: { versionNumber: 'desc' } },
        expenses: { include: { account: { select: { id: true, name: true } } } },
      },
    })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...r,
      expenses: r.expenses.map((e) => ({
        ...e,
        tutar: Number(e.tutar),
      })),
    })
  } catch (error) {
    console.error('Nitelik degisiklik get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

/** Güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.propertyAttributeChange.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const scalarFields = [
      'propertyId', 'islemTuru', 'status', 'basvuruTarihi', 'hedefTamamlanmaTarihi', 'sonucTarihi',
      'assignedUserId', 'notes', 'eskiNitelik', 'yeniNitelik', 'degisenAlanlar', 'kurum', 'dosyaNo', 'islemYapanKisi', 'takipLinki',
    ]
    for (const key of scalarFields) {
      const v = body[key]
      if (v === undefined) continue
      if (['basvuruTarihi', 'hedefTamamlanmaTarihi', 'sonucTarihi'].includes(key)) data[key] = v ? new Date(String(v)) : null
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (key === 'islemTuru' && ISLEM_TURU_LIST.includes(v as (typeof ISLEM_TURU_LIST)[number])) data[key] = v
      else if (key === 'degisenAlanlar') data[key] = Array.isArray(v) ? v : null
      else if (key === 'assignedUserId') data[key] = v === '' || v == null ? null : String(v)
      else if (typeof v === 'string') data[key] = v
    }

    const updated = await prisma.propertyAttributeChange.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Nitelik degisiklik update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

/** Sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.propertyAttributeChange.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Nitelik degisiklik delete error:', error)
    return NextResponse.json({ error: 'Kayıt silinemedi' }, { status: 500 })
  }
}
