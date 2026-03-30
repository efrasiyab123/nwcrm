import { NextRequest, NextResponse } from 'next/server'
import { degerArtisHesapla } from '@/lib/deger-artis-hesapla'

/** POST: Hesaplama yap (kaydetmeden). Body: alisTarihi, alisBedeli, tapuMasraflari, digerGiderler, satisTarihi, satisBedeli, satisMasraflari, yiUfeAlis, yiUfeSatis */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({})) as {
      alisTarihi?: string
      alisBedeli?: number
      tapuMasraflari?: number
      digerGiderler?: number
      satisTarihi?: string
      satisBedeli?: number
      satisMasraflari?: number
      yiUfeAlis?: number
      yiUfeSatis?: number
    }

    const alisTarihi = body.alisTarihi ? new Date(body.alisTarihi) : null
    const satisTarihi = body.satisTarihi ? new Date(body.satisTarihi) : null
    if (!alisTarihi || !satisTarihi) {
      return NextResponse.json({ error: 'Alış ve satış tarihi zorunludur' }, { status: 400 })
    }
    if (satisTarihi < alisTarihi) {
      return NextResponse.json({ error: 'Satış tarihi alış tarihinden önce olamaz' }, { status: 400 })
    }

    const sonuc = degerArtisHesapla({
      alisTarihi,
      satisTarihi,
      alisBedeli: Number(body.alisBedeli) || 0,
      tapuMasraflari: Number(body.tapuMasraflari) || 0,
      digerGiderler: Number(body.digerGiderler) || 0,
      satisBedeli: Number(body.satisBedeli) || 0,
      satisMasraflari: Number(body.satisMasraflari) || 0,
      yiUfeAlis: Number(body.yiUfeAlis) || 1,
      yiUfeSatis: Number(body.yiUfeSatis) || 1,
    })

    return NextResponse.json(sonuc)
  } catch (error) {
    console.error('Deger artis hesapla error:', error)
    return NextResponse.json({ error: 'Hesaplama yapılamadı' }, { status: 500 })
  }
}
