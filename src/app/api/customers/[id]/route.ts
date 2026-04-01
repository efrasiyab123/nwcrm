import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const customer = await prisma.customer.findUnique({ where: { id } })
    if (!customer) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
    return NextResponse.json(customer)
  } catch (error) {
    console.error('Get customer error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.customer.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })

    const body = await req.json()
    const {
      tip,
      adSoyad,
      firmaAdi,
      tcNo,
      vergiNo,
      vergiDairesi,
      durum,
      telefon,
      telefon2,
      email,
      ulke,
      sehir,
      ilce,
      mahalle,
      adres,
      kaynak,
      aralikMin,
      aralikMax,
      puan,
      etiketler,
      sevmez,
      ozelNot,
      talepler,
      timeline,
    } = body as Record<string, unknown>

    if (!adSoyad || typeof adSoyad !== 'string' || !adSoyad.trim()) {
      return NextResponse.json({ error: 'Ad soyad gerekli' }, { status: 400 })
    }
    if (!telefon || typeof telefon !== 'string' || !telefon.trim()) {
      return NextResponse.json({ error: 'Telefon gerekli' }, { status: 400 })
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        tip: typeof tip === 'string' ? tip : null,
        adSoyad: String(adSoyad).trim(),
        firmaAdi: typeof firmaAdi === 'string' ? firmaAdi.trim() || null : null,
        tcNo: typeof tcNo === 'string' ? tcNo.trim() || null : null,
        vergiNo: typeof vergiNo === 'string' ? vergiNo.trim() || null : null,
        vergiDairesi: typeof vergiDairesi === 'string' ? vergiDairesi.trim() || null : null,
        durum: typeof durum === 'string' ? durum : 'Aktif',
        telefon: String(telefon).trim(),
        telefon2: typeof telefon2 === 'string' ? telefon2.trim() || null : null,
        email: typeof email === 'string' ? email.trim() : '',
        ulke: typeof ulke === 'string' ? ulke.trim() || null : null,
        sehir: typeof sehir === 'string' ? sehir.trim() || null : null,
        ilce: typeof ilce === 'string' ? ilce.trim() || null : null,
        mahalle: typeof mahalle === 'string' ? mahalle.trim() || null : null,
        adres: typeof adres === 'string' ? adres.trim() || null : null,
        kaynak: typeof kaynak === 'string' ? kaynak.trim() || null : null,
        aralikMin: typeof aralikMin === 'string' ? aralikMin.trim() || null : null,
        aralikMax: typeof aralikMax === 'string' ? aralikMax.trim() || null : null,
        puan: typeof puan === 'number' ? puan : puan != null ? Number(puan) : null,
        etiketler: typeof etiketler === 'string' ? etiketler.trim() || null : null,
        sevmez: typeof sevmez === 'string' ? sevmez.trim() || null : null,
        ozelNot: typeof ozelNot === 'string' ? ozelNot.trim() || null : null,
        talepler: Array.isArray(talepler) ? talepler : null,
        timeline: Array.isArray(timeline) ? timeline : null,
      },
    })

    await logPersonnelAction(req, {
      action: 'CUSTOMER_UPDATED',
      entityType: 'CUSTOMER',
      entityId: customer.id,
      entityLabel: customer.adSoyad,
      payload: { tip: customer.tip, telefon: customer.telefon, email: customer.email, durum: customer.durum },
    })

    return NextResponse.json({ success: true, customer })
  } catch (error) {
    console.error('Update customer error:', error)
    return NextResponse.json({ error: 'Müşteri güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.customer.findUnique({ where: { id }, select: { id: true, adSoyad: true } })
    await prisma.customer.delete({ where: { id } })
    await logPersonnelAction(req, {
      action: 'CUSTOMER_DELETED',
      entityType: 'CUSTOMER',
      entityId: id,
      entityLabel: existing?.adSoyad || id,
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Delete customer error:', error)
    const message = error instanceof Error ? error.message : ''
    if (message.toLowerCase().includes('foreign key')) {
      return NextResponse.json(
        { error: 'Bu müşteri başka kayıtlarla ilişkili olduğu için silinemiyor.' },
        { status: 400 }
      )
    }
    return NextResponse.json({ error: 'Müşteri silinemedi' }, { status: 500 })
  }
}
