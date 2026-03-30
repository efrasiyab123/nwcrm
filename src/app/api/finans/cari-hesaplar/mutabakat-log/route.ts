import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Seçili cari + dönem için mutabakat log getir (en son kayıt) */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const cashCariId = searchParams.get('cashCariId')
    const from = searchParams.get('from')
    const to = searchParams.get('to')
    if (!cashCariId || !from || !to) return NextResponse.json({ error: 'cashCariId, from, to zorunlu' }, { status: 400 })

    const log = await prisma.mutabakatLog.findFirst({
      where: {
        cashCariId,
        periodFrom: new Date(from),
        periodTo: new Date(to),
      },
      orderBy: { notedAt: 'desc' },
    })
    return NextResponse.json(log || null)
  } catch (error) {
    console.error('Mutabakat log GET error:', error)
    return NextResponse.json({ error: 'Mutabakat log alınamadı' }, { status: 500 })
  }
}

/** Mutabakat durumu kaydet (Gönderildi, Okundu, Onaylandı, Red edildi) */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { cashCariId, periodFrom, periodTo, status } = body as {
      cashCariId?: string
      periodFrom?: string
      periodTo?: string
      status?: string
    }
    if (!cashCariId || !periodFrom || !periodTo || !status) {
      return NextResponse.json({ error: 'cashCariId, periodFrom, periodTo, status zorunlu' }, { status: 400 })
    }
    const valid = ['SENT', 'READ', 'APPROVED', 'REJECTED']
    if (!valid.includes(status)) return NextResponse.json({ error: 'Geçersiz status' }, { status: 400 })

    const cari = await prisma.cashCari.findUnique({ where: { id: cashCariId } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const log = await prisma.mutabakatLog.create({
      data: {
        cashCariId,
        periodFrom: new Date(periodFrom),
        periodTo: new Date(periodTo),
        status,
      },
    })
    return NextResponse.json(log, { status: 201 })
  } catch (error) {
    console.error('Mutabakat log POST error:', error)
    return NextResponse.json({ error: 'Mutabakat durumu kaydedilemedi' }, { status: 500 })
  }
}
