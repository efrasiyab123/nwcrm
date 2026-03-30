import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { degerArtisHesapla } from '@/lib/deger-artis-hesapla'

/** Tek kayıt + hesaplama sonucu */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const row = await prisma.degerArtisHesaplama.findUnique({
      where: { id },
      include: { property: true },
    })
    if (!row) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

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
    console.error('Deger artis get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}
