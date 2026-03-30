import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'DOCS_PENDING', 'APPOINTMENT_SET', 'UNDER_REVIEW', 'READY_FOR_TRANSFER', 'TRANSFER_COMPLETED', 'CANCELLED'] as const
const TYPE_LIST = ['ALIS', 'SATIS', 'DEVIR'] as const

/** Tek tapu işlemi detayı */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const t = await prisma.tapuTransaction.findUnique({
      where: { id },
      include: {
        property: true,
        malikCari: true,
        malikCustomer: true,
        musteriCari: true,
        musteriCustomer: true,
        vekilCari: true,
        bank: true,
        documents: { orderBy: { versionNumber: 'desc' } },
      },
    })
    if (!t) return NextResponse.json({ error: 'Tapu işlemi bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...t,
      islemBedeli: t.islemBedeli != null ? Number(t.islemBedeli) : null,
      krediTutari: t.krediTutari != null ? Number(t.krediTutari) : null,
      kapora: t.kapora != null ? Number(t.kapora) : null,
      tapuHarci: t.tapuHarci != null ? Number(t.tapuHarci) : null,
      masraflar: t.masraflar != null ? Number(t.masraflar) : null,
      komisyon: t.komisyon != null ? Number(t.komisyon) : null,
    })
  } catch (error) {
    console.error('Tapu transaction get error:', error)
    return NextResponse.json({ error: 'Tapu işlemi alınamadı' }, { status: 500 })
  }
}

/** Güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.tapuTransaction.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Tapu işlemi bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const scalarFields = [
      'propertyId', 'transactionType', 'status', 'malikCariId', 'malikCustomerId', 'musteriCariId', 'musteriCustomerId', 'vekilCariId', 'bankId',
      'krediDurumu', 'krediTutari', 'krediDosyaNo', 'islemTarihi', 'randevuTarihi', 'tapuIl', 'tapuIlce', 'tapuMudurluk', 'notes',
      'islemBedeli', 'currency', 'odemeTipi', 'kapora', 'tapuHarci', 'masraflar', 'komisyon', 'propertySaleId',
    ]
    for (const key of scalarFields) {
      const v = body[key]
      if (v === undefined) continue
      if (key === 'islemTarihi' || key === 'randevuTarihi') data[key] = v ? new Date(String(v)) : null
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (key === 'transactionType' && TYPE_LIST.includes(v as (typeof TYPE_LIST)[number])) data[key] = v
      else if (['krediTutari', 'islemBedeli', 'kapora', 'tapuHarci', 'masraflar', 'komisyon'].includes(key)) data[key] = v != null ? Number(v) : null
      else if (['vekilCariId', 'bankId', 'malikCariId', 'malikCustomerId', 'musteriCariId', 'musteriCustomerId'].includes(key)) data[key] = v === '' || v == null ? null : String(v)
      else if (typeof v === 'string' || typeof v === 'number') data[key] = v
    }

    const updated = await prisma.tapuTransaction.update({ where: { id }, data })
    return NextResponse.json({
      ...updated,
      islemBedeli: updated.islemBedeli != null ? Number(updated.islemBedeli) : null,
      krediTutari: updated.krediTutari != null ? Number(updated.krediTutari) : null,
      kapora: updated.kapora != null ? Number(updated.kapora) : null,
      tapuHarci: updated.tapuHarci != null ? Number(updated.tapuHarci) : null,
      masraflar: updated.masraflar != null ? Number(updated.masraflar) : null,
      komisyon: updated.komisyon != null ? Number(updated.komisyon) : null,
    })
  } catch (error) {
    console.error('Tapu transaction update error:', error)
    return NextResponse.json({ error: 'Tapu işlemi güncellenemedi' }, { status: 500 })
  }
}

/** Sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.tapuTransaction.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Tapu transaction delete error:', error)
    return NextResponse.json({ error: 'Tapu işlemi silinemedi' }, { status: 500 })
  }
}
