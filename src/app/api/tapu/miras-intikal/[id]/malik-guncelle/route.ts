import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Tapu tamamlandığında taşınmaz malik bilgisini mirasçıların adlarıyla güncelle */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({
      where: { id },
      include: {
        property: true,
        heirs: { include: { cashCari: { select: { name: true } } }, orderBy: { mirasPayi: 'desc' } },
      },
    })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    if (r.status !== 'COMPLETED') {
      return NextResponse.json({ error: 'Sadece tamamlanmış intikal kayıtları için malik güncellenebilir' }, { status: 400 })
    }
    if (r.malikGuncellendiAt) {
      return NextResponse.json({ error: 'Malik bilgisi bu kayıt için zaten güncellendi' }, { status: 400 })
    }
    if (!r.heirs?.length) {
      return NextResponse.json({ error: 'En az bir mirasçı tanımlı olmalı' }, { status: 400 })
    }

    // Yeni malik: mirasçı isimleri (pay ile veya virgülle)
    const names = r.heirs.map((h) => `${h.cashCari.name} (%${Number(h.mirasPayi)})`).join(', ')
    const newOwnerName = names.slice(0, 500) // alan sınırı varsa

    await prisma.$transaction([
      prisma.property.update({
        where: { id: r.propertyId },
        data: { ownerName: newOwnerName },
      }),
      prisma.inheritance.update({
        where: { id },
        data: { malikGuncellendiAt: new Date() },
      }),
    ])

    return NextResponse.json({ ok: true, ownerName: newOwnerName })
  } catch (error) {
    console.error('Malik guncelle error:', error)
    return NextResponse.json({ error: 'Malik güncellenemedi' }, { status: 500 })
  }
}
