import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'DEATH_RECORDED', 'VERASET_PENDING', 'VERASET_COMPLETED', 'TAX_DECLARED', 'TAX_PAID', 'TAPU_PENDING', 'COMPLETED', 'CANCELLED'] as const

/** Liste: propertyId, status, q, sort */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'created_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) where.status = status
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { notes: { contains: q, mode: 'insensitive' } },
        { adliyeDosyaNo: { contains: q, mode: 'insensitive' } },
        { intikalDosyaNo: { contains: q, mode: 'insensitive' } },
        { deceasedCari: { name: { contains: q, mode: 'insensitive' } } },
      ]
    }

    type Order = { deathDate?: 'asc' | 'desc'; createdAt?: 'asc' | 'desc'; processStartDate?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ createdAt: 'desc' }]
    if (sort === 'death_desc') orderBy = [{ deathDate: 'desc' }]
    else if (sort === 'death_asc') orderBy = [{ deathDate: 'asc' }]
    else if (sort === 'process_desc') orderBy = [{ processStartDate: 'desc' }]

    const list = await prisma.inheritance.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true, address: true } },
        deceasedCari: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
        heirs: { select: { id: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
      },
    })

    const serialized = list.map((r) => ({
      ...r,
      intikalDosyaNo: r.intikalDosyaNo ?? null,
      deathDate: r.deathDate?.toISOString?.() ?? null,
      processStartDate: r.processStartDate?.toISOString?.() ?? null,
      adliyeBasvuruTarihi: r.adliyeBasvuruTarihi?.toISOString?.() ?? null,
      adliyeSonucTarihi: r.adliyeSonucTarihi?.toISOString?.() ?? null,
      noterTarih: r.noterTarih?.toISOString?.() ?? null,
      vergiBeyanTarihi: r.vergiBeyanTarihi?.toISOString?.() ?? null,
      belediyeBeyanTarihi: r.belediyeBeyanTarihi?.toISOString?.() ?? null,
      tapuBasvuruTarihi: r.tapuBasvuruTarihi?.toISOString?.() ?? null,
      tapuRandevuTarihi: r.tapuRandevuTarihi?.toISOString?.() ?? null,
      tapuTamamlanmaTarihi: r.tapuTamamlanmaTarihi?.toISOString?.() ?? null,
      malikGuncellendiAt: r.malikGuncellendiAt?.toISOString?.() ?? null,
      vergiMatrah: r.vergiMatrah != null ? Number(r.vergiMatrah) : null,
      vergiTahakkuk: r.vergiTahakkuk != null ? Number(r.vergiTahakkuk) : null,
      belediyeHarc: r.belediyeHarc != null ? Number(r.belediyeHarc) : null,
      heirCount: r.heirs.length,
      hasDocument: r.documents.length > 0,
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Miras intikal list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

const INTIKAL_TURU_LIST = ['YASAL_MIRAS', 'VASIYET', 'MAHKEME_KARARI'] as const

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}
function toNum(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Yeni intikal kaydı - intikalDosyaNo otomatik (INT-YYYY-NNNN), heirs ve expenses kabul edilir */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const {
      propertyId,
      deceasedCariId,
      deathDate,
      olumYeri,
      intikalTuru,
      assignedUserId,
      processStartDate,
      notes,
      status,
      adliyeBasvuruTarihi,
      adliyeDosyaNo,
      adliyeMahkeme,
      adliyeKararTarihi,
      adliyeSonucTarihi,
      adliyeDurum,
      vergiDairesi,
      vergiBeyanTarihi,
      vergiBeyanYili,
      vergiMatrah,
      vergiTahakkuk,
      vergiTaksitSayisi,
      vergiIlkTaksitTarihi,
      vergiOdemeDurumu,
      rayicBedel,
      ekspertizDegeri,
      degerlemeKaynagi,
      belediyeBeyanTarihi,
      belediyeYeniMalikBildirimi,
      belediyeHarc,
      tapuBasvuruTarihi,
      tapuRandevuTarihi,
      tapuMudurluk,
      tapuTamamlanmaTarihi,
      tapuYeniMalikKaydi,
      heirs,
      expenses,
    } = body as Record<string, unknown>

    if (!propertyId || !deceasedCariId || !deathDate) {
      return NextResponse.json({ error: 'Taşınmaz, vefat eden malik (cari) ve ölüm tarihi zorunludur' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: String(propertyId) } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })
    const cari = await prisma.cashCari.findUnique({ where: { id: String(deceasedCariId) } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const stat = status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number]) ? status : 'DRAFT'
    const tur = intikalTuru && INTIKAL_TURU_LIST.includes(intikalTuru as (typeof INTIKAL_TURU_LIST)[number]) ? intikalTuru : null

    const y = new Date().getFullYear()
    const count = await prisma.inheritance.count({ where: { createdAt: { gte: new Date(y, 0, 1), lt: new Date(y + 1, 0, 1) } } })
    const intikalDosyaNo = `INT-${y}-${String(count + 1).padStart(4, '0')}`

    const created = await prisma.inheritance.create({
      data: {
        intikalDosyaNo,
        propertyId: String(propertyId),
        deceasedCariId: String(deceasedCariId),
        deathDate: new Date(String(deathDate)),
        olumYeri: olumYeri ? String(olumYeri) : null,
        intikalTuru: tur == null ? null : String(tur),
        assignedUserId: assignedUserId ? String(assignedUserId) : null,
        processStartDate: toDate(processStartDate),
        notes: notes ? String(notes) : null,
        status: String(stat),
        adliyeBasvuruTarihi: toDate(adliyeBasvuruTarihi),
        adliyeDosyaNo: adliyeDosyaNo ? String(adliyeDosyaNo) : null,
        adliyeMahkeme: adliyeMahkeme ? String(adliyeMahkeme) : null,
        adliyeKararTarihi: toDate(adliyeKararTarihi),
        adliyeSonucTarihi: toDate(adliyeSonucTarihi),
        adliyeDurum: adliyeDurum ? String(adliyeDurum) : null,
        vergiDairesi: vergiDairesi ? String(vergiDairesi) : null,
        vergiBeyanTarihi: toDate(vergiBeyanTarihi),
        vergiBeyanYili: toNum(vergiBeyanYili) ?? null,
        vergiMatrah: toNum(vergiMatrah) ?? null,
        vergiTahakkuk: toNum(vergiTahakkuk) ?? null,
        vergiTaksitSayisi: toNum(vergiTaksitSayisi) ?? null,
        vergiIlkTaksitTarihi: toDate(vergiIlkTaksitTarihi),
        vergiOdemeDurumu: vergiOdemeDurumu ? String(vergiOdemeDurumu) : null,
        rayicBedel: toNum(rayicBedel) ?? null,
        ekspertizDegeri: toNum(ekspertizDegeri) ?? null,
        degerlemeKaynagi: degerlemeKaynagi ? String(degerlemeKaynagi) : null,
        belediyeBeyanTarihi: toDate(belediyeBeyanTarihi),
        belediyeYeniMalikBildirimi: belediyeYeniMalikBildirimi ? String(belediyeYeniMalikBildirimi) : null,
        belediyeHarc: toNum(belediyeHarc) ?? null,
        tapuBasvuruTarihi: toDate(tapuBasvuruTarihi),
        tapuRandevuTarihi: toDate(tapuRandevuTarihi),
        tapuMudurluk: tapuMudurluk ? String(tapuMudurluk) : null,
        tapuTamamlanmaTarihi: toDate(tapuTamamlanmaTarihi),
        tapuYeniMalikKaydi: tapuYeniMalikKaydi ? String(tapuYeniMalikKaydi) : null,
      },
      include: {
        property: { select: { id: true, title: true } },
        deceasedCari: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
      },
    })

    const heirList = Array.isArray(heirs) ? heirs : []
    for (const h of heirList) {
      const cashCariId = h.cashCariId
      const mirasPayi = Math.min(100, Math.max(0, Number(h.mirasPayi) || 0))
      if (!cashCariId) continue
      await prisma.inheritanceHeir.create({
        data: {
          inheritanceId: created.id,
          cashCariId: String(cashCariId),
          mirasPayi,
          tckn: h.tckn ? String(h.tckn) : null,
          yakinlikDerecesi: ['es', 'cocuk', 'anne', 'baba', 'kardes', 'diger'].includes(h.yakinlikDerecesi) ? h.yakinlikDerecesi : 'diger',
          vekilCariId: h.vekilCariId ? String(h.vekilCariId) : null,
          notes: h.notes ? String(h.notes) : null,
        },
      })
    }

    const expenseList = Array.isArray(expenses) ? expenses : []
    const KALEM = ['NOTER', 'TAPU_HARCI', 'BELEDIYE_HARCI', 'VERGI', 'DIGER'] as const
    for (const e of expenseList) {
      const kalem = KALEM.includes(e.kalemTipi) ? e.kalemTipi : 'DIGER'
      const tutar = Number(e.tutar)
      if (!tutar || tutar <= 0) continue
      await prisma.inheritanceExpense.create({
        data: {
          inheritanceId: created.id,
          kalemTipi: kalem,
          tutar,
          currency: e.currency || 'TRY',
          odemeTarihi: e.odemeTarihi ? new Date(String(e.odemeTarihi)) : null,
          odemeYontemi: e.odemeYontemi ? String(e.odemeYontemi) : null,
          accountId: e.accountId ? String(e.accountId) : null,
          notes: e.notes ? String(e.notes) : null,
        },
      })
    }

    return NextResponse.json({
      ...created,
      deathDate: created.deathDate.toISOString(),
      processStartDate: created.processStartDate?.toISOString?.() ?? null,
      intikalDosyaNo: created.intikalDosyaNo,
    }, { status: 201 })
  } catch (error) {
    console.error('Miras intikal create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
