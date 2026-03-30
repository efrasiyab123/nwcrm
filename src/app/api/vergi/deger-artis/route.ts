import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { degerArtisHesapla } from '@/lib/deger-artis-hesapla'

/** Liste: propertyId, satisYili */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')?.trim() || null
    const satisYili = searchParams.get('satisYili') ? Number(searchParams.get('satisYili')) : null

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (satisYili != null && !Number.isNaN(satisYili)) {
      const start = new Date(satisYili, 0, 1)
      const end = new Date(satisYili, 11, 31, 23, 59, 59)
      where.satisTarihi = { gte: start, lte: end }
    }

    const list = await prisma.degerArtisHesaplama.findMany({
      where,
      orderBy: { satisTarihi: 'desc' },
      include: { property: { select: { id: true, title: true } } },
    })

    const serialized = list.map((r) => ({
      ...r,
      alisBedeli: Number(r.alisBedeli),
      tapuMasraflari: Number(r.tapuMasraflari),
      digerGiderler: Number(r.digerGiderler),
      satisBedeli: Number(r.satisBedeli),
      satisMasraflari: Number(r.satisMasraflari),
      yiUfeAlis: Number(r.yiUfeAlis),
      yiUfeSatis: Number(r.yiUfeSatis),
    }))

    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Deger artis list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

/** Yeni hesaplama kaydı (kayıt + hesaplama sonucu döner) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const {
      propertyId,
      alisTarihi,
      alisBedeli,
      tapuMasraflari,
      digerGiderler,
      satisTarihi,
      satisBedeli,
      satisMasraflari,
      yiUfeAlis,
      yiUfeSatis,
      notes,
    } = body

    if (!propertyId || !alisTarihi || !satisTarihi) {
      return NextResponse.json({ error: 'Taşınmaz, alış tarihi ve satış tarihi zorunludur' }, { status: 400 })
    }

    const property = await prisma.property.findUnique({ where: { id: propertyId as string } })
    if (!property) return NextResponse.json({ error: 'Taşınmaz bulunamadı' }, { status: 404 })

    const row = await prisma.degerArtisHesaplama.create({
      data: {
        propertyId: String(propertyId),
        alisTarihi: new Date(alisTarihi as string),
        alisBedeli: Number(alisBedeli) || 0,
        tapuMasraflari: Number(tapuMasraflari) || 0,
        digerGiderler: Number(digerGiderler) || 0,
        satisTarihi: new Date(satisTarihi as string),
        satisBedeli: Number(satisBedeli) || 0,
        satisMasraflari: Number(satisMasraflari) || 0,
        yiUfeAlis: Number(yiUfeAlis) || 1,
        yiUfeSatis: Number(yiUfeSatis) || 1,
        notes: (notes as string) || null,
      },
      include: { property: true },
    })

    const hesaplama = degerArtisHesapla({
      alisTarihi: row.alisTarihi,
      satisTarihi: row.satisTarihi,
      alisBedeli: Number(row.alisBedeli),
      tapuMasraflari: Number(row.tapuMasraflari),
      digerGiderler: Number(row.digerGiderler),
      satisBedeli: Number(row.satisBedeli),
      satisMasraflari: Number(row.satisMasraflari),
      yiUfeAlis: Number(row.yiUfeAlis),
      yiUfeSatis: Number(row.yiUfeSatis),
    })

    return NextResponse.json({
      ...row,
      alisBedeli: Number(row.alisBedeli),
      tapuMasraflari: Number(row.tapuMasraflari),
      digerGiderler: Number(row.digerGiderler),
      satisBedeli: Number(row.satisBedeli),
      satisMasraflari: Number(row.satisMasraflari),
      yiUfeAlis: Number(row.yiUfeAlis),
      yiUfeSatis: Number(row.yiUfeSatis),
      hesaplama,
    })
  } catch (error) {
    console.error('Deger artis create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
