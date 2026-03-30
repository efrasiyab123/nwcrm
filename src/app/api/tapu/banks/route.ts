import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Liste: ?all=1 ise tüm bankalar (admin), yoksa sadece aktifler (dropdown) */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const all = searchParams.get('all') === '1'
    const list = await prisma.bank.findMany({
      where: all ? undefined : { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { bankName: 'asc' }],
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('Banks list error:', error)
    return NextResponse.json({ error: 'Bankalar alınamadı' }, { status: 500 })
  }
}

/** Admin: Tüm bankalar (aktif/pasif) - liste sayfası için */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const { bankName, isActive = true, displayOrder = 0 } = body as Record<string, unknown>
    if (!bankName || typeof bankName !== 'string' || !bankName.trim()) {
      return NextResponse.json({ error: 'Banka adı gerekli' }, { status: 400 })
    }
    const bank = await prisma.bank.create({
      data: {
        bankName: String(bankName).trim(),
        isActive: !!isActive,
        displayOrder: Number(displayOrder) || 0,
      },
    })
    return NextResponse.json(bank, { status: 201 })
  } catch (error) {
    console.error('Bank create error:', error)
    return NextResponse.json({ error: 'Banka eklenemedi' }, { status: 500 })
  }
}
