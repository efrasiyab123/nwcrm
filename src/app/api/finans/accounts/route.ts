import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Kasa/Banka hesaplarını listele (pasifler dahil yönetim için) */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const activeOnly = searchParams.get('activeOnly') !== 'false'
    const accounts = await prisma.account.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    })
    const serialized = accounts.map((a) => ({
      ...a,
      openingBalance: Number(a.openingBalance),
    }))
    return NextResponse.json(serialized)
  } catch (error) {
    console.error('Accounts GET error:', error)
    return NextResponse.json({ error: 'Hesaplar alınamadı' }, { status: 500 })
  }
}

/** Yeni hesap ekle (Kasa, Banka, POS, Çek-Senet) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, type, currency, openingBalance, order } = body as {
      name?: string
      type?: string
      currency?: string
      openingBalance?: number
      order?: number
    }
    if (!name || !type || !name.trim()) {
      return NextResponse.json({ error: 'Hesap adı ve türü zorunludur' }, { status: 400 })
    }
    const validTypes = ['KASA', 'BANKA', 'POS', 'CECK_SENET']
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: 'Tür: KASA, BANKA, POS veya CECK_SENET olmalı' }, { status: 400 })
    }
    const curr = (currency ?? 'TRY').toUpperCase()
    const maxOrder = await prisma.account.findFirst({ orderBy: { order: 'desc' }, select: { order: true } })
    const account = await prisma.account.create({
      data: {
        name: name.trim(),
        type,
        currency: curr,
        openingBalance: openingBalance != null ? Number(openingBalance) : 0,
        order: order != null ? Number(order) : (maxOrder?.order ?? 0) + 1,
      },
    })
    return NextResponse.json(
      { ...account, openingBalance: Number(account.openingBalance) },
      { status: 201 }
    )
  } catch (error) {
    console.error('Accounts POST error:', error)
    return NextResponse.json({ error: 'Hesap eklenemedi' }, { status: 500 })
  }
}
