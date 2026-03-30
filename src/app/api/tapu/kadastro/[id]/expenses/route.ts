import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const KALEM_TIPI_LIST = ['HARITA_MUHENDISI', 'KADASTRO_HARCI', 'BELEDIYE_HARCI', 'OLCUM_MASRAFI', 'DIGER'] as const

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const rec = await prisma.cadastreProcess.findUnique({ where: { id }, select: { id: true } })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const list = await prisma.cadastreExpense.findMany({
      where: { cadastreId: id },
      orderBy: { odemeTarihi: 'desc' },
      include: { account: { select: { id: true, name: true } } },
    })
    return NextResponse.json(list.map((e) => ({ ...e, tutar: Number(e.tutar) })))
  } catch (error) {
    console.error('Kadastro expenses list error:', error)
    return NextResponse.json({ error: 'Masraflar alınamadı' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const rec = await prisma.cadastreProcess.findUnique({ where: { id } })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const { kalemTipi, tutar, currency, odemeTarihi, odemeYontemi, accountId, dekontDocumentId, notes } = body as Record<string, unknown>
    if (!kalemTipi || !tutar || Number(tutar) <= 0) return NextResponse.json({ error: 'Masraf kalemi ve tutar zorunludur' }, { status: 400 })
    const kalem = KALEM_TIPI_LIST.includes(kalemTipi as (typeof KALEM_TIPI_LIST)[number]) ? kalemTipi : 'DIGER'

    const expense = await prisma.cadastreExpense.create({
      data: {
        cadastreId: id,
        kalemTipi: String(kalem),
        tutar: Number(tutar),
        currency: currency ? String(currency) : 'TRY',
        odemeTarihi: odemeTarihi ? new Date(String(odemeTarihi)) : null,
        odemeYontemi: odemeYontemi ? String(odemeYontemi) : null,
        accountId: accountId ? String(accountId) : null,
        dekontDocumentId: dekontDocumentId ? String(dekontDocumentId) : null,
        notes: notes ? String(notes) : null,
      },
      include: { account: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...expense, tutar: Number(expense.tutar) }, { status: 201 })
  } catch (error) {
    console.error('Kadastro expense create error:', error)
    return NextResponse.json({ error: 'Masraf eklenemedi' }, { status: 500 })
  }
}
