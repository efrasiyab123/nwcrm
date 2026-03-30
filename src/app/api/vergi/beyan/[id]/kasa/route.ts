import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Bu kayda kasa hareketi ekle (IN/OUT) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id: beyanId } = await params
    const body = await req.json().catch(() => ({})) as { hareket: string; tutar: number; tarih?: string; aciklama?: string }
    const beyan = await prisma.vergiBeyan.findUnique({ where: { id: beyanId } })
    if (!beyan) return NextResponse.json({ error: 'Beyan bulunamadı' }, { status: 404 })

    const kasa = await prisma.vergiBeyanKasa.create({
      data: {
        beyanId,
        hareket: (body.hareket === 'OUT' ? 'OUT' : 'IN') as string,
        tutar: Number(body.tutar),
        tarih: body.tarih ? new Date(body.tarih) : new Date(),
        aciklama: body.aciklama || null,
      },
    })
    return NextResponse.json({ ...kasa, tutar: Number(kasa.tutar) })
  } catch (error) {
    console.error('Kasa add error:', error)
    return NextResponse.json({ error: 'Kasa hareketi eklenemedi' }, { status: 500 })
  }
}
