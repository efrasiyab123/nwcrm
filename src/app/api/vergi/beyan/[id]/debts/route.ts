import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Borç satırı ekle */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: beyanId } = await params
    const body = await req.json().catch(() => ({})) as { tur?: string; turAciklama?: string; tutar: number; sonOdemeTarihi?: string; odendi?: boolean; makbuzPath?: string }
    const beyan = await prisma.vergiBeyan.findUnique({ where: { id: beyanId } })
    if (!beyan) return NextResponse.json({ error: 'Beyan bulunamadı' }, { status: 404 })

    const debt = await prisma.vergiBeyanDebt.create({
      data: {
        beyanId,
        tur: body.tur || 'Emlak Vergisi',
        turAciklama: body.turAciklama?.trim() || null,
        tutar: Number(body.tutar),
        sonOdemeTarihi: body.sonOdemeTarihi ? new Date(body.sonOdemeTarihi) : null,
        odendi: Boolean(body.odendi),
        makbuzPath: body.makbuzPath || null,
      },
    })
    return NextResponse.json({ ...debt, tutar: Number(debt.tutar) })
  } catch (error) {
    console.error('Debt add error:', error)
    return NextResponse.json({ error: 'Borç eklenemedi' }, { status: 500 })
  }
}
