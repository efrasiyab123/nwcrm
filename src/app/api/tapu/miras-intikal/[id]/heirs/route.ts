import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const YAKINLIK_LIST = ['es', 'cocuk', 'anne', 'baba', 'kardes', 'diger'] as const

/** Mirasçı listesi (detay zaten ana GET'te geliyor; ek filtre gerekirse kullanılır) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({ where: { id }, select: { id: true } })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const list = await prisma.inheritanceHeir.findMany({
      where: { inheritanceId: id },
      include: { cashCari: { select: { id: true, name: true } }, vekilCari: { select: { id: true, name: true } } },
    })
    return NextResponse.json(list.map((h) => ({ ...h, mirasPayi: Number(h.mirasPayi) })))
  } catch (error) {
    console.error('Miras heirs list error:', error)
    return NextResponse.json({ error: 'Mirasçılar alınamadı' }, { status: 500 })
  }
}

/** Mirasçı ekle */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({ where: { id } })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const { cashCariId, mirasPayi, tckn, yakinlikDerecesi, vekilCariId, notes } = body as Record<string, unknown>
    if (!cashCariId || mirasPayi == null) {
      return NextResponse.json({ error: 'Mirasçı cari ve miras payı zorunludur' }, { status: 400 })
    }
    const pay = Math.min(100, Math.max(0, Number(mirasPayi)))
    const yakinlik = yakinlikDerecesi && YAKINLIK_LIST.includes(yakinlikDerecesi as (typeof YAKINLIK_LIST)[number]) ? yakinlikDerecesi : 'diger'

    const cari = await prisma.cashCari.findUnique({ where: { id: String(cashCariId) } })
    if (!cari) return NextResponse.json({ error: 'Cari bulunamadı' }, { status: 404 })

    const heir = await prisma.inheritanceHeir.create({
      data: {
        inheritanceId: id,
        cashCariId: String(cashCariId),
        mirasPayi: pay,
        tckn: tckn ? String(tckn) : null,
        yakinlikDerecesi: String(yakinlik),
        vekilCariId: vekilCariId ? String(vekilCariId) : null,
        notes: notes ? String(notes) : null,
      },
      include: { cashCari: { select: { id: true, name: true } }, vekilCari: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...heir, mirasPayi: Number(heir.mirasPayi) }, { status: 201 })
  } catch (error) {
    console.error('Miras heir create error:', error)
    return NextResponse.json({ error: 'Mirasçı eklenemedi' }, { status: 500 })
  }
}
