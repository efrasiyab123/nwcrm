import { currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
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

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = (await req.json().catch(() => ({}))) as { durum?: string; reviewNote?: string }
    const durum = String(body.durum || '').trim()
    const reviewNote = String(body.reviewNote || '').trim()

    if (!durum) return NextResponse.json({ error: 'Durum zorunlu' }, { status: 400 })

    const viewer = await currentAccess(req)
    if (!viewer) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const customer = await prisma.customer.findFirst({
      where: withCustomerOffice(viewer, { id }),
      select: { id: true, talepler: true, ozelNot: true },
    })
    if (!customer) return NextResponse.json({ error: 'Basvuru bulunamadi' }, { status: 404 })

    const talepler = parseTalepler(customer.talepler)
    if (!talepler.length) return NextResponse.json({ error: 'Talep verisi yok' }, { status: 400 })

    const updatedTalep = {
      ...talepler[0],
      durum,
      reviewNote: reviewNote || undefined,
      reviewedAt: new Date().toISOString(),
    }
    const nextTalepler = [updatedTalep, ...talepler.slice(1)]

    const updated = await prisma.customer.update({
      where: { id },
      data: {
        talepler: nextTalepler,
        ozelNot: reviewNote || customer.ozelNot,
      },
      select: { id: true, talepler: true, ozelNot: true },
    })

    return NextResponse.json({ success: true, customer: updated })
  } catch (error) {
    console.error('Update property application error:', error)
    return NextResponse.json({ error: 'Basvuru guncellenemedi' }, { status: 500 })
  }
}
