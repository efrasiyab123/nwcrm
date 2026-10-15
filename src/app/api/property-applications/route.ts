import { withCustomerOffice } from '@/lib/office-scope'
import { currentAccess } from '@/lib/access-control'
import { HQ_OFFICE_ID } from '@/lib/office-scope'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

type WebTalep = {
  id: string
  durum: string
  kategori: string
  islemTipi: string
  sehir: string
  ilce: string
  aciklama: string
  kaynak: 'web'
  createdAt: string
  reviewedAt?: string
  reviewNote?: string
}

function parseTalepler(value: unknown): WebTalep[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is WebTalep => typeof v === 'object' && v !== null) as WebTalep[]
}

export async function GET(req: NextRequest) {
  try {
    const viewer = await currentAccess(req)
    if (!viewer) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const list = await prisma.customer.findMany({
      where: withCustomerOffice(viewer, { OR: [{ tip: 'WebTalep' }, { kaynak: 'Web Sitesi Talebi' }] }),
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        id: true,
        adSoyad: true,
        telefon: true,
        email: true,
        sehir: true,
        ilce: true,
        kaynak: true,
        createdAt: true,
        ozelNot: true,
        talepler: true,
      },
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('List property applications error:', error)
    return NextResponse.json({ error: 'Basvurular getirilemedi' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const member = await currentAccess(req)
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
    const adSoyad = String(body.adSoyad || '').trim()
    const telefon = String(body.telefon || '').trim()
    const email = String(body.email || '').trim()
    const sehir = String(body.sehir || '').trim()
    const ilce = String(body.ilce || '').trim()
    const kategori = String(body.kategori || 'Konut').trim()
    const islemTipi = String(body.islemTipi || 'Satılık').trim()
    const aciklama = String(body.aciklama || '').trim()

    if (!adSoyad) return NextResponse.json({ error: 'Ad Soyad zorunlu' }, { status: 400 })
    if (!telefon) return NextResponse.json({ error: 'Telefon zorunlu' }, { status: 400 })

    const talep: WebTalep = {
      id: `web-${Date.now()}`,
      durum: 'Yeni',
      kategori,
      islemTipi,
      sehir,
      ilce,
      aciklama,
      kaynak: 'web',
      createdAt: new Date().toISOString(),
    }

    const customer = await prisma.customer.create({
      data: {
        officeId: member?.officeId ?? HQ_OFFICE_ID,
        tip: 'WebTalep',
        adSoyad,
        telefon,
        email,
        sehir: sehir || null,
        ilce: ilce || null,
        kaynak: 'Web Sitesi Talebi',
        talepler: [talep],
        ozelNot: aciklama || null,
      },
      select: { id: true },
    })

    return NextResponse.json({ success: true, id: customer.id }, { status: 201 })
  } catch (error) {
    console.error('Create property application error:', error)
    return NextResponse.json({ error: 'Basvuru kaydedilemedi' }, { status: 500 })
  }
}
