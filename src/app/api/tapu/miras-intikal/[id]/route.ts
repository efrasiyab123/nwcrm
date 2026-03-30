import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'DEATH_RECORDED', 'VERASET_PENDING', 'VERASET_COMPLETED', 'TAX_DECLARED', 'TAX_PAID', 'TAPU_PENDING', 'COMPLETED', 'CANCELLED'] as const

/** Tek kayıt detayı */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.inheritance.findUnique({
      where: { id },
      include: {
        property: true,
        deceasedCari: true,
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        heirs: { include: { cashCari: { select: { id: true, name: true, phone: true, vknTckn: true } }, vekilCari: { select: { id: true, name: true } } } },
        documents: { orderBy: { versionNumber: 'desc' } },
        taxInstallments: { orderBy: { installmentNo: 'asc' } },
        expenses: { include: { account: { select: { id: true, name: true } } } },
      },
    })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const dateKeys = ['deathDate', 'processStartDate', 'adliyeBasvuruTarihi', 'adliyeKararTarihi', 'adliyeSonucTarihi', 'noterTarih', 'vergiBeyanTarihi', 'vergiIlkTaksitTarihi', 'belediyeBeyanTarihi', 'tapuBasvuruTarihi', 'tapuRandevuTarihi', 'tapuTamamlanmaTarihi', 'malikGuncellendiAt']
    const out: Record<string, unknown> = { ...r } as Record<string, unknown>
    dateKeys.forEach((k) => { const v = (r as Record<string, unknown>)[k]; if (v instanceof Date) out[k] = v.toISOString() })
    if (r.vergiMatrah != null) out.vergiMatrah = Number(r.vergiMatrah)
    if (r.vergiTahakkuk != null) out.vergiTahakkuk = Number(r.vergiTahakkuk)
    if (r.belediyeHarc != null) out.belediyeHarc = Number(r.belediyeHarc)
    if (r.rayicBedel != null) out.rayicBedel = Number(r.rayicBedel)
    if (r.ekspertizDegeri != null) out.ekspertizDegeri = Number(r.ekspertizDegeri)
    if (Array.isArray(r.heirs)) out.heirs = r.heirs.map((h) => ({ ...h, mirasPayi: Number(h.mirasPayi) }))
    if (Array.isArray(r.taxInstallments)) out.taxInstallments = r.taxInstallments.map((t) => ({ ...t, amount: Number(t.amount), paidAmount: Number(t.paidAmount) }))
    if (Array.isArray(r.expenses)) out.expenses = r.expenses.map((e) => ({ ...e, tutar: Number(e.tutar) }))
    return NextResponse.json(out)
  } catch (error) {
    console.error('Miras intikal get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

/** Güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.inheritance.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const dateFields = [
      'deathDate', 'processStartDate', 'adliyeBasvuruTarihi', 'adliyeKararTarihi', 'adliyeSonucTarihi', 'noterTarih',
      'vergiBeyanTarihi', 'vergiIlkTaksitTarihi', 'belediyeBeyanTarihi', 'tapuBasvuruTarihi', 'tapuRandevuTarihi', 'tapuTamamlanmaTarihi',
    ]
    const decimalFields = ['vergiMatrah', 'vergiTahakkuk', 'belediyeHarc', 'rayicBedel', 'ekspertizDegeri']
    const data: Record<string, unknown> = {}
    const skipKeys = ['heirs', 'expenses']
    for (const [key, v] of Object.entries(body)) {
      if (v === undefined || skipKeys.includes(key)) continue
      if (dateFields.includes(key)) data[key] = v ? new Date(String(v)) : null
      else if (decimalFields.includes(key)) data[key] = v != null && v !== '' ? Number(v) : null
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (key === 'noterVarMi' || key === 'noterVekaletDuzenlendiMi') data[key] = Boolean(v)
      else if (['vergiBeyanYili', 'vergiTaksitSayisi'].includes(key)) data[key] = v != null && v !== '' ? Number(v) : null
      else if (key === 'assignedUserId') data[key] = v === '' || v == null ? null : String(v)
      else if (key === 'intikalTuru' && ['YASAL_MIRAS', 'VASIYET', 'MAHKEME_KARARI'].includes(String(v))) data[key] = v
      else if (typeof v === 'string') data[key] = v
      else if (typeof v === 'number' || typeof v === 'boolean') data[key] = v
    }

    await prisma.inheritance.update({ where: { id }, data })

    const heirsPayload = Array.isArray(body.heirs) ? body.heirs : null
    if (heirsPayload) {
      await prisma.inheritanceHeir.deleteMany({ where: { inheritanceId: id } })
      const YAK = ['es', 'cocuk', 'anne', 'baba', 'kardes', 'diger']
      for (const h of heirsPayload) {
        if (!h.cashCariId) continue
        await prisma.inheritanceHeir.create({
          data: {
            inheritanceId: id,
            cashCariId: String(h.cashCariId),
            mirasPayi: Math.min(100, Math.max(0, Number(h.mirasPayi) || 0)),
            tckn: h.tckn ? String(h.tckn) : null,
            yakinlikDerecesi: YAK.includes(h.yakinlikDerecesi) ? h.yakinlikDerecesi : 'diger',
            vekilCariId: h.vekilCariId ? String(h.vekilCariId) : null,
            notes: h.notes ? String(h.notes) : null,
          },
        })
      }
    }

    const expensesPayload = Array.isArray(body.expenses) ? body.expenses : null
    if (expensesPayload) {
      await prisma.inheritanceExpense.deleteMany({ where: { inheritanceId: id } })
      const KALEM = ['NOTER', 'TAPU_HARCI', 'BELEDIYE_HARCI', 'VERGI', 'DIGER'] as const
      for (const e of expensesPayload) {
        const tutar = Number(e.tutar)
        if (!tutar || tutar <= 0) continue
        await prisma.inheritanceExpense.create({
          data: {
            inheritanceId: id,
            kalemTipi: KALEM.includes(e.kalemTipi) ? e.kalemTipi : 'DIGER',
            tutar,
            currency: e.currency || 'TRY',
            odemeTarihi: e.odemeTarihi ? new Date(String(e.odemeTarihi)) : null,
            odemeYontemi: e.odemeYontemi ? String(e.odemeYontemi) : null,
            accountId: e.accountId ? String(e.accountId) : null,
            notes: e.notes ? String(e.notes) : null,
          },
        })
      }
    }

    const updated = await prisma.inheritance.findUnique({
      where: { id },
      include: {
        property: true,
        deceasedCari: true,
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
        heirs: { include: { cashCari: { select: { id: true, name: true, phone: true, vknTckn: true } }, vekilCari: { select: { id: true, name: true } } } },
        documents: { orderBy: { versionNumber: 'desc' } },
        taxInstallments: { orderBy: { installmentNo: 'asc' } },
        expenses: { include: { account: { select: { id: true, name: true } } } },
      },
    })
    if (!updated) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const u: Record<string, unknown> = { ...updated } as Record<string, unknown>
    ;['deathDate', 'processStartDate', 'adliyeBasvuruTarihi', 'adliyeKararTarihi', 'adliyeSonucTarihi', 'noterTarih', 'vergiBeyanTarihi', 'vergiIlkTaksitTarihi', 'belediyeBeyanTarihi', 'tapuBasvuruTarihi', 'tapuRandevuTarihi', 'tapuTamamlanmaTarihi', 'malikGuncellendiAt'].forEach((k) => {
      const v = (updated as Record<string, unknown>)[k]
      if (v instanceof Date) u[k] = v.toISOString()
    })
    if (updated.vergiMatrah != null) u.vergiMatrah = Number(updated.vergiMatrah)
    if (updated.vergiTahakkuk != null) u.vergiTahakkuk = Number(updated.vergiTahakkuk)
    if (updated.belediyeHarc != null) u.belediyeHarc = Number(updated.belediyeHarc)
    if (updated.rayicBedel != null) u.rayicBedel = Number(updated.rayicBedel)
    if (updated.ekspertizDegeri != null) u.ekspertizDegeri = Number(updated.ekspertizDegeri)
    if (Array.isArray(updated.heirs)) u.heirs = updated.heirs.map((h) => ({ ...h, mirasPayi: Number(h.mirasPayi) }))
    if (Array.isArray(updated.taxInstallments)) u.taxInstallments = updated.taxInstallments.map((t) => ({ ...t, amount: Number(t.amount), paidAmount: Number(t.paidAmount) }))
    if (Array.isArray(updated.expenses)) u.expenses = updated.expenses.map((e) => ({ ...e, tutar: Number(e.tutar) }))
    return NextResponse.json(u)
  } catch (error) {
    console.error('Miras intikal update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

/** Sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.inheritance.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Miras intikal delete error:', error)
    return NextResponse.json({ error: 'Kayıt silinemedi' }, { status: 500 })
  }
}
