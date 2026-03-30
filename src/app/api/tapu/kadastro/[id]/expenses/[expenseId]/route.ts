import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const KALEM_TIPI_LIST = ['HARITA_MUHENDISI', 'KADASTRO_HARCI', 'BELEDIYE_HARCI', 'OLCUM_MASRAFI', 'DIGER'] as const

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; expenseId: string }> }
) {
  try {
    const { id, expenseId } = await params
    const existing = await prisma.cadastreExpense.findFirst({ where: { id: expenseId, cadastreId: id } })
    if (!existing) return NextResponse.json({ error: 'Masraf bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}
    const keys = ['kalemTipi', 'tutar', 'currency', 'odemeTarihi', 'odemeYontemi', 'accountId', 'dekontDocumentId', 'notes']
    for (const key of keys) {
      const v = body[key]
      if (v === undefined) continue
      if (key === 'odemeTarihi') data[key] = v ? new Date(String(v)) : null
      else if (key === 'tutar') data[key] = Number(v)
      else if (key === 'kalemTipi' && KALEM_TIPI_LIST.includes(v as (typeof KALEM_TIPI_LIST)[number])) data[key] = v
      else if (['accountId', 'dekontDocumentId'].includes(key)) data[key] = v === '' || v == null ? null : String(v)
      else if (typeof v === 'string') data[key] = v
    }

    const updated = await prisma.cadastreExpense.update({
      where: { id: expenseId },
      data,
      include: { account: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...updated, tutar: Number(updated.tutar) })
  } catch (error) {
    console.error('Kadastro expense update error:', error)
    return NextResponse.json({ error: 'Masraf güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; expenseId: string }> }
) {
  try {
    const { id, expenseId } = await params
    const existing = await prisma.cadastreExpense.findFirst({ where: { id: expenseId, cadastreId: id } })
    if (!existing) return NextResponse.json({ error: 'Masraf bulunamadı' }, { status: 404 })
    await prisma.cadastreExpense.delete({ where: { id: expenseId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Kadastro expense delete error:', error)
    return NextResponse.json({ error: 'Masraf silinemedi' }, { status: 500 })
  }
}
