import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Muhasebe cari havuzu listele */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const type = searchParams.get('type')
    const list = await prisma.cashCari.findMany({
      where: type ? { type } : undefined,
      orderBy: { name: 'asc' },
      take: 500,
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('Caris GET error:', error)
    return NextResponse.json({ error: 'Cari listesi alınamadı' }, { status: 500 })
  }
}

/** Muhasebe havuzuna yeni cari ekle */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, type, vknTckn, vergiDairesi, address, phone, email, description, specialties, score, isActiveWorker, status, iban, defaultCurrency, riskLimit, defaultDueDays, defaultVatProfile, defaultTevkifat } = body as {
      name?: string
      type?: string
      vknTckn?: string
      vergiDairesi?: string
      address?: string
      phone?: string
      email?: string
      description?: string
      specialties?: string[] | null
      score?: number
      isActiveWorker?: boolean
      status?: string
      iban?: string
      defaultCurrency?: string
      riskLimit?: number
      defaultDueDays?: number
      defaultVatProfile?: string
      defaultTevkifat?: number
    }
    if (!name || !name.trim()) {
      return NextResponse.json({ error: 'Cari adı/unvan zorunludur' }, { status: 400 })
    }
    const validTypes = ['Musteri', 'Tedarikci', 'Personel', 'ResmiKurum', 'Diger']
    const validStatus = ['ACTIVE', 'BLOCKED', 'LEGAL_PROCESS', 'BLACKLISTED']
    const cariType = type && validTypes.includes(type) ? type : 'Diger'
    const cariStatus = status && validStatus.includes(status) ? status : 'ACTIVE'
    const cari = await prisma.cashCari.create({
      data: {
        name: name.trim(),
        type: cariType,
        vknTckn: vknTckn?.trim() || null,
        vergiDairesi: vergiDairesi?.trim() || null,
        address: address?.trim() || null,
        phone: phone?.trim() || null,
        email: email?.trim() || null,
        description: description?.trim() || null,
        specialties: Array.isArray(specialties) ? specialties.filter((x) => typeof x === 'string' && x.trim()) : Prisma.DbNull,
        score: score != null ? Number(score) : 0,
        isActiveWorker: isActiveWorker ?? true,
        status: cariStatus,
        iban: iban?.trim() || null,
        defaultCurrency: defaultCurrency || 'TRY',
        riskLimit: riskLimit != null ? riskLimit : null,
        defaultDueDays: defaultDueDays != null ? defaultDueDays : null,
        defaultVatProfile: defaultVatProfile || null,
        defaultTevkifat: defaultTevkifat != null ? defaultTevkifat : null,
      },
    })
    return NextResponse.json(cari, { status: 201 })
  } catch (error) {
    console.error('Caris POST error:', error)
    return NextResponse.json({ error: 'Cari eklenemedi' }, { status: 500 })
  }
}
