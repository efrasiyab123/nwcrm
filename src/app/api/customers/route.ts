import { currentAccess } from '@/lib/access-control'
import { withCustomerOffice } from '@/lib/office-scope'
import { normalizedPhone } from '@/lib/crm-workflow'
import { findCustomerByPhone } from '@/lib/customer-phone'
import { workflowSettings } from '@/lib/crm-automation'
import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { logPersonnelAction } from '@/lib/personnel-action-log'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tip = searchParams.get('tip')
    const q = searchParams.get('q')?.trim()
    const member = await currentAccess(req)
    if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const where: Record<string, unknown> = {}
    if (tip) where.tip = tip
    if (q) {
      where.OR = [
        { adSoyad: { contains: q, mode: 'insensitive' } },
        { firmaAdi: { contains: q, mode: 'insensitive' } },
        { telefon: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
      ]
    }
    const list = await prisma.customer.findMany({
      where: withCustomerOffice(member, where),
      orderBy: { createdAt: 'desc' },
      take: q ? 50 : 500,
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('List customers error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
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
    // Phone and e-mail are optional: a contact can be saved first and completed later.
    const phoneText = typeof telefon === 'string' ? telefon.trim() : ''

    const actor = await currentAccess(req)
    if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const phone = normalizedPhone(phoneText)
    const ROLE_NAMES = ['BUYER', 'TENANT', 'OWNER', 'INVESTOR']
    const requestedRoles = [...new Set([...(Array.isArray(body.roles) ? body.roles.filter((r: unknown): r is string => typeof r === 'string' && ROLE_NAMES.includes(r)) : []), ...(tip === 'Malik' ? ['OWNER'] : [])])]
    const isOwner = requestedRoles.includes('OWNER')
    const settings = await workflowSettings()
    const customer = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
        // Phone numbers are unique across the whole network so offices do not register the same person twice.
        const duplicate = await findCustomerByPhone(tx, phone)
        if (duplicate) throw new Error((duplicate.officeId ?? actor.officeId) === actor.officeId ? 'DUPLICATE_CUSTOMER' : 'DUPLICATE_OTHER_OFFICE')
        let advisorId = actor.id
        if (!isOwner && settings.autoAssign && settings.advisorIds.length) {
          const active = await tx.user.findMany({
            where: { id: { in: settings.advisorIds }, isActive: true, officeId: actor.officeId },
            orderBy: { id: 'asc' },
            select: { id: true },
          })
          if (active.length) {
            const cursor = await tx.crmAccessPolicy.findUnique({ where: { id: 'lead-rotation' } })
            const index = Number((cursor?.data as { index?: number } | null)?.index || 0)
            advisorId = active[index % active.length].id
            await tx.crmAccessPolicy.upsert({
              where: { id: 'lead-rotation' },
              create: { id: 'lead-rotation', data: { index: index + 1 } },
              update: { data: { index: index + 1 } },
            })
          }
        }
        return tx.customer.create({
          data: {
            advisorId,
            officeId: actor.officeId,
            roles: requestedRoles,
            // Owners are ordinary customers with the OWNER role; the old separate "Malik" type is no longer written.
            tip: typeof tip === 'string' ? (tip === 'Malik' ? 'Kisi' : tip) : null,
            adSoyad: String(adSoyad).trim(),
            firmaAdi: typeof firmaAdi === 'string' ? firmaAdi.trim() || null : null,
            tcNo: typeof tcNo === 'string' ? tcNo.trim() || null : null,
            vergiNo: typeof vergiNo === 'string' ? vergiNo.trim() || null : null,
            vergiDairesi: typeof vergiDairesi === 'string' ? vergiDairesi.trim() || null : null,
            durum: typeof durum === 'string' ? durum : 'Aktif',
            telefon: phoneText,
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
            talepler: Array.isArray(talepler) ? talepler : Prisma.DbNull,
            timeline: Array.isArray(timeline) ? timeline : Prisma.DbNull,
          },
        })
      },
      { timeout: 30000 },
    )

    await logPersonnelAction(req, {
      action: 'CUSTOMER_CREATED',
      entityType: 'CUSTOMER',
      entityId: customer.id,
      entityLabel: customer.adSoyad,
      payload: { tip: customer.tip, telefon: customer.telefon, email: customer.email },
    })

    return NextResponse.json({ success: true, customer }, { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === 'DUPLICATE_OTHER_OFFICE')
      return NextResponse.json({ error: 'Bu telefon numarası başka bir ofiste kayıtlı. Ağdaki talepler ekranından paylaşım isteyebilirsiniz.' }, { status: 409 })
    if (error instanceof Error && error.message === 'DUPLICATE_CUSTOMER')
      return NextResponse.json({ error: 'Bu telefon numarasıyla müşteri zaten kayıtlı. Önce mevcut kaydı kontrol edin.' }, { status: 409 })
    console.error('Create customer error:', error)
    return NextResponse.json({ error: 'Müşteri kaydedilemedi' }, { status: 500 })
  }
}
