import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tip = searchParams.get('tip')
    const q = searchParams.get('q')?.trim()
    const where: Record<string, unknown> = {}
    if (tip) where.tip = tip
    if (q) {
      where.OR = [
        { adSoyad: { contains: q, mode: 'insensitive' } },
        { firmaAdi: { contains: q, mode: 'insensitive' } },
        { telefon: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ]
    }
    const list = await prisma.customer.findMany({
      where: Object.keys(where).length ? where : undefined,
      orderBy: { createdAt: 'desc' },
      take: q ? 50 : 500,
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('List customers error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      tip,
      adSoyad,
      firmaAdi,
      tcNo,
      vergiNo,
      vergiDairesi,
      durum,
      telefon,
      telefon2,
      email,
      ulke,
      sehir,
      ilce,
      mahalle,
      adres,
      kaynak,
      aralikMin,
      aralikMax,
      puan,
      etiketler,
      sevmez,
      ozelNot,
      talepler,
      timeline,
    } = body as Record<string, unknown>

    if (!adSoyad || typeof adSoyad !== 'string' || !adSoyad.trim()) {
      return NextResponse.json({ error: 'Ad soyad gerekli' }, { status: 400 })
    }
    if (!telefon || typeof telefon !== 'string' || !telefon.trim()) {
      return NextResponse.json({ error: 'Telefon gerekli' }, { status: 400 })
    }

    const customer = await prisma.customer.create({
      data: {
        tip: typeof tip === 'string' ? tip : null,
        adSoyad: String(adSoyad).trim(),
        firmaAdi: typeof firmaAdi === 'string' ? firmaAdi.trim() || null : null,
        tcNo: typeof tcNo === 'string' ? tcNo.trim() || null : null,
        vergiNo: typeof vergiNo === 'string' ? vergiNo.trim() || null : null,
        vergiDairesi: typeof vergiDairesi === 'string' ? vergiDairesi.trim() || null : null,
        durum: typeof durum === 'string' ? durum : 'Aktif',
        telefon: String(telefon).trim(),
        telefon2: typeof telefon2 === 'string' ? telefon2.trim() || null : null,
        email: typeof email === 'string' ? email.trim() : '',
        ulke: typeof ulke === 'string' ? ulke.trim() || null : null,
        sehir: typeof sehir === 'string' ? sehir.trim() || null : null,
        ilce: typeof ilce === 'string' ? ilce.trim() || null : null,
        mahalle: typeof mahalle === 'string' ? mahalle.trim() || null : null,
        adres: typeof adres === 'string' ? adres.trim() || null : null,
        kaynak: typeof kaynak === 'string' ? kaynak.trim() || null : null,
        aralikMin: typeof aralikMin === 'string' ? aralikMin.trim() || null : null,
        aralikMax: typeof aralikMax === 'string' ? aralikMax.trim() || null : null,
        puan: typeof puan === 'number' ? puan : puan != null ? Number(puan) : null,
        etiketler: typeof etiketler === 'string' ? etiketler.trim() || null : null,
        sevmez: typeof sevmez === 'string' ? sevmez.trim() || null : null,
        ozelNot: typeof ozelNot === 'string' ? ozelNot.trim() || null : null,
        talepler: Array.isArray(talepler) ? talepler : null,
        timeline: Array.isArray(timeline) ? timeline : null,
      },
    })

    await logPersonnelAction(req, {
      action: 'CUSTOMER_CREATED',
      entityType: 'CUSTOMER',
      entityId: customer.id,
      entityLabel: customer.adSoyad,
      payload: { tip: customer.tip, telefon: customer.telefon, email: customer.email },
    })

    return NextResponse.json({ success: true, customer }, { status: 201 })
  } catch (error) {
    console.error('Create customer error:', error)
    return NextResponse.json({ error: 'Müşteri kaydedilemedi' }, { status: 500 })
  }
}
