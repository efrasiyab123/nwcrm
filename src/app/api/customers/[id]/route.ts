import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'
import { findCustomerByPhone } from '@/lib/customer-phone'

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

    if (adSoyad !== undefined && (typeof adSoyad !== 'string' || !adSoyad.trim())) {
      return NextResponse.json({ error: 'Ad soyad gerekli' }, { status: 400 })
    }
    // A changed phone number must not collide with another customer; an empty one is allowed.
    if (typeof telefon === 'string' && telefon.trim() && telefon.trim() !== existing.telefon) {
      const duplicate = await findCustomerByPhone(prisma, telefon, id)
      if (duplicate) return NextResponse.json({ error: 'Bu telefon numarası başka bir müşteride kayıtlı. Önce o kaydı kontrol edin.' }, { status: 409 })
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        tip: body.tip === undefined ? undefined : typeof tip === 'string' ? tip : null,
        adSoyad: body.adSoyad === undefined ? undefined : String(adSoyad).trim(),
        firmaAdi: body.firmaAdi === undefined ? undefined : typeof firmaAdi === 'string' ? firmaAdi.trim() || null : null,
        tcNo: body.tcNo === undefined ? undefined : typeof tcNo === 'string' ? tcNo.trim() || null : null,
        vergiNo: body.vergiNo === undefined ? undefined : typeof vergiNo === 'string' ? vergiNo.trim() || null : null,
        vergiDairesi: body.vergiDairesi === undefined ? undefined : typeof vergiDairesi === 'string' ? vergiDairesi.trim() || null : null,
        durum: body.durum === undefined ? undefined : typeof durum === 'string' ? durum : 'Aktif',
        telefon: body.telefon === undefined ? undefined : typeof telefon === 'string' ? telefon.trim() : '',
        telefon2: body.telefon2 === undefined ? undefined : typeof telefon2 === 'string' ? telefon2.trim() || null : null,
        email: body.email === undefined ? undefined : typeof email === 'string' ? email.trim() : '',
        ulke: body.ulke === undefined ? undefined : typeof ulke === 'string' ? ulke.trim() || null : null,
        sehir: body.sehir === undefined ? undefined : typeof sehir === 'string' ? sehir.trim() || null : null,
        ilce: body.ilce === undefined ? undefined : typeof ilce === 'string' ? ilce.trim() || null : null,
        mahalle: body.mahalle === undefined ? undefined : typeof mahalle === 'string' ? mahalle.trim() || null : null,
        adres: body.adres === undefined ? undefined : typeof adres === 'string' ? adres.trim() || null : null,
        kaynak: body.kaynak === undefined ? undefined : typeof kaynak === 'string' ? kaynak.trim() || null : null,
        aralikMin: body.aralikMin === undefined ? undefined : typeof aralikMin === 'string' ? aralikMin.trim() || null : null,
        aralikMax: body.aralikMax === undefined ? undefined : typeof aralikMax === 'string' ? aralikMax.trim() || null : null,
        puan: body.puan === undefined ? undefined : typeof puan === 'number' ? puan : puan != null ? Number(puan) : null,
        etiketler: body.etiketler === undefined ? undefined : typeof etiketler === 'string' ? etiketler.trim() || null : null,
        sevmez: body.sevmez === undefined ? undefined : typeof sevmez === 'string' ? sevmez.trim() || null : null,
        ozelNot: body.ozelNot === undefined ? undefined : typeof ozelNot === 'string' ? ozelNot.trim() || null : null,
        talepler: body.talepler === undefined ? undefined : Array.isArray(talepler) ? talepler : Prisma.DbNull,
        timeline: body.timeline === undefined ? undefined : Array.isArray(timeline) ? timeline : Prisma.DbNull,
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
