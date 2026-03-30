import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Bu kira geliri beyanına kasa hareketi ekle (alındı/verildi) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: kiraBeyanId } = await params
    const body = await req.json().catch(() => ({})) as { hareket: string; tutar: number; tarih?: string; aciklama?: string }
    const beyan = await prisma.kiraGeliriBeyan.findUnique({ where: { id: kiraBeyanId } })
    if (!beyan) return NextResponse.json({ error: 'Kira geliri beyanı bulunamadı' }, { status: 404 })

    const kasa = await prisma.kiraGeliriBeyanKasa.create({
      data: {
        kiraBeyanId,
        hareket: body.hareket === 'OUT' ? 'OUT' : 'IN',
        tutar: Number(body.tutar),
        tarih: body.tarih ? new Date(body.tarih) : new Date(),
        aciklama: body.aciklama?.trim() || null,
      },
    })
    return NextResponse.json({ ...kasa, tutar: Number(kasa.tutar) })
  } catch (error) {
    console.error('Kira beyan kasa add error:', error)
    return NextResponse.json({ error: 'Kasa hareketi eklenemedi' }, { status: 500 })
  }
}
