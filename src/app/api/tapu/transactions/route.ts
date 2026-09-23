import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'DOCS_PENDING', 'APPOINTMENT_SET', 'UNDER_REVIEW', 'READY_FOR_TRANSFER', 'TRANSFER_COMPLETED', 'CANCELLED'] as const
const TYPE_LIST = ['ALIS', 'SATIS', 'DEVIR'] as const

/** Liste: propertyId, status, transactionType, bankId, q, sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const transactionType = searchParams.get('transactionType')
    const bankId = searchParams.get('bankId')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'date_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status) where.status = status
    if (transactionType && TYPE_LIST.includes(transactionType as (typeof TYPE_LIST)[number])) where.transactionType = transactionType
    if (bankId) where.bankId = bankId
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { malikCari: { name: { contains: q, mode: 'insensitive' } } },
        { malikCustomer: { adSoyad: { contains: q, mode: 'insensitive' } } },
        { malikCustomer: { firmaAdi: { contains: q, mode: 'insensitive' } } },
        { musteriCari: { name: { contains: q, mode: 'insensitive' } } },
        { musteriCustomer: { adSoyad: { contains: q, mode: 'insensitive' } } },
        { musteriCustomer: { firmaAdi: { contains: q, mode: 'insensitive' } } },
        { notes: { contains: q, mode: 'insensitive' } },
        { tapuIl: { contains: q, mode: 'insensitive' } },
        { tapuMudurluk: { contains: q, mode: 'insensitive' } },
      ]
    }

    type Order = { islemTarihi?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; randevuTarihi?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ islemTarihi: 'desc' }]
    if (sort === 'date_asc') orderBy = [{ islemTarihi: 'asc' }]
    else if (sort === 'date_desc') orderBy = [{ islemTarihi: 'desc' }]
    else if (sort === 'created_desc') orderBy = [{ createdAt: 'desc' }]
    else if (sort === 'randevu_asc') orderBy = [{ randevuTarihi: 'asc' }]

    const list = await prisma.tapuTransaction.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, address: true, city: true } },
        malikCari: { select: { id: true, name: true } },
        malikCustomer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        musteriCari: { select: { id: true, name: true } },
        musteriCustomer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        vekilCari: { select: { id: true, name: true } },
        bank: { select: { id: true, bankName: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
      },
    })

    const serialized = list.map((t) => ({
      ...t,
      islemBedeli: t.islemBedeli != null ? Number(t.islemBedeli) : null,
      krediTutari: t.krediTutari != null ? Number(t.krediTutari) : null,
      kapora: t.kapora != null ? Number(t.kapora) : null,
      tapuHarci: t.tapuHarci != null ? Number(t.tapuHarci) : null,
      masraflar: t.masraflar != null ? Number(t.masraflar) : null,
      komisyon: t.komisyon != null ? Number(t.komisyon) : null,
      hasDocument: t.documents.length > 0,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Tapu transactions list error:', error)
    return NextResponse.json({ error: 'Tapu işlem listesi alınamadı' }, { status: 500 })
  }
}

/** Yeni tapu işlemi */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      transactionType,
      status,
      malikCariId,
      malikCustomerId,
      musteriCariId,
      musteriCustomerId,
      vekilCariId,
      bankId,
      krediDurumu,
      krediTutari,
      krediDosyaNo,
      islemTarihi,
      randevuTarihi,
      tapuIl,
      tapuIlce,
      tapuMudurluk,
      notes,
      islemBedeli,
      currency,
      odemeTipi,
      kapora,
      tapuHarci,
      masraflar,
      komisyon,
    } = body as Record<string, unknown>

    if (!propertyId || !islemTarihi) {
      return NextResponse.json({ error: 'Taşınmaz ve işlem tarihi zorunludur' }, { status: 400 })
    }
    const hasMalik = !!(malikCariId || malikCustomerId)
    const hasMusteri = !!(musteriCariId || musteriCustomerId)
    if (!hasMalik) return NextResponse.json({ error: 'Malik (malik listesinden veya cari) seçiniz' }, { status: 400 })
    if (!hasMusteri) return NextResponse.json({ error: 'Müşteri (müşteri listesinden veya cari) seçiniz' }, { status: 400 })

    const type = transactionType && TYPE_LIST.includes(transactionType as (typeof TYPE_LIST)[number]) ? transactionType : 'SATIS'
    const stat = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'DRAFT'

    const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })
    if (malikCariId) {
      const malik = await prisma.cashCari.findUnique({ where: { id: String(malikCariId) } })
      if (!malik) return NextResponse.json({ error: 'Malik cari bulunamadı' }, { status: 404 })
    }
    if (malikCustomerId) {
      const malik = await prisma.customer.findUnique({ where: { id: String(malikCustomerId) } })
      if (!malik) return NextResponse.json({ error: 'Malik bulunamadı' }, { status: 404 })
    }
    if (musteriCariId) {
      const musteri = await prisma.cashCari.findUnique({ where: { id: String(musteriCariId) } })
      if (!musteri) return NextResponse.json({ error: 'Müşteri cari bulunamadı' }, { status: 404 })
    }
    if (musteriCustomerId) {
      const musteri = await prisma.customer.findUnique({ where: { id: String(musteriCustomerId) } })
      if (!musteri) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    }
    if (vekilCariId) {
      const vekil = await prisma.cashCari.findUnique({ where: { id: String(vekilCariId) } })
      if (!vekil) return NextResponse.json({ error: 'Vekil cari bulunamadı' }, { status: 404 })
    }
    if (bankId) {
      const bank = await prisma.bank.findUnique({ where: { id: String(bankId) } })
      if (!bank) return NextResponse.json({ error: 'Banka bulunamadı' }, { status: 404 })
    }

    const created = await prisma.tapuTransaction.create({
      data: {
        propertyId: String(propertyId),
        transactionType: String(type),
        status: String(stat),
        malikCariId: malikCariId ? String(malikCariId) : null,
        malikCustomerId: malikCustomerId ? String(malikCustomerId) : null,
        musteriCariId: musteriCariId ? String(musteriCariId) : null,
        musteriCustomerId: musteriCustomerId ? String(musteriCustomerId) : null,
        vekilCariId: vekilCariId ? String(vekilCariId) : null,
        bankId: bankId ? String(bankId) : null,
        krediDurumu: krediDurumu ? String(krediDurumu) : null,
        krediTutari: krediTutari != null ? Number(krediTutari) : null,
        krediDosyaNo: krediDosyaNo ? String(krediDosyaNo) : null,
        islemTarihi: new Date(String(islemTarihi)),
        randevuTarihi: randevuTarihi ? new Date(String(randevuTarihi)) : null,
        tapuIl: tapuIl ? String(tapuIl) : null,
        tapuIlce: tapuIlce ? String(tapuIlce) : null,
        tapuMudurluk: tapuMudurluk ? String(tapuMudurluk) : null,
        notes: notes ? String(notes) : null,
        islemBedeli: islemBedeli != null ? Number(islemBedeli) : null,
        currency: currency ? String(currency) : 'TRY',
        odemeTipi: odemeTipi ? String(odemeTipi) : null,
        kapora: kapora != null ? Number(kapora) : null,
        tapuHarci: tapuHarci != null ? Number(tapuHarci) : null,
        masraflar: masraflar != null ? Number(masraflar) : null,
        komisyon: komisyon != null ? Number(komisyon) : null,
      },
      include: {
        property: { select: { id: true, title: true } },
        malikCari: { select: { id: true, name: true } },
        malikCustomer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        musteriCari: { select: { id: true, name: true } },
        musteriCustomer: { select: { id: true, adSoyad: true, firmaAdi: true } },
        bank: { select: { id: true, bankName: true } },
      },
    })
    return NextResponse.json({
      ...created,
      islemBedeli: created.islemBedeli != null ? Number(created.islemBedeli) : null,
      krediTutari: created.krediTutari != null ? Number(created.krediTutari) : null,
      kapora: created.kapora != null ? Number(created.kapora) : null,
      tapuHarci: created.tapuHarci != null ? Number(created.tapuHarci) : null,
      masraflar: created.masraflar != null ? Number(created.masraflar) : null,
      komisyon: created.komisyon != null ? Number(created.komisyon) : null,
    }, { status: 201 })
  } catch (error) {
    console.error('Tapu transaction create error:', error)
    return NextResponse.json({ error: 'Tapu işlemi oluşturulamadı' }, { status: 500 })
  }
}
