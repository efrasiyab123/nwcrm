import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const STATUS_LIST = ['DRAFT', 'APPLIED', 'UNDER_REVIEW', 'APPROVED', 'COMPLETED', 'REJECTED', 'CANCELLED'] as const
const ISLEM_TURU_LIST = ['YOLU_OLMAYAN', 'IMAR_INCELEME', 'IFRAZ', 'TEVHID', 'YOLA_TERK', 'SINIR_DUZELTME', 'ALAN_GUNCELLEME', 'NITELIK_DEGISIM_TAKIP', 'KADASTRO_ITIRAZ', 'DIGER'] as const

function toDate(v: unknown): Date | null {
  if (!v) return null
  try { return new Date(String(v)) } catch { return null }
}
function toNum(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}
function toBool(v: unknown, d = false): boolean {
  if (typeof v === 'boolean') return v
  if (typeof v === 'string') return ['true', '1', 'yes', 'evet'].includes(v.toLowerCase())
  if (typeof v === 'number') return v === 1
  return d
}

function calcRisk(input: { yoluVarMi?: unknown; imarVarMi?: unknown; tapuTuru?: unknown; mevcutNitelik?: unknown; imarBekliyorMu?: unknown; yolaTerkGerekiyorMu?: unknown }) {
  const risks: string[] = []
  let score = 0
  if (!toBool(input.yoluVarMi, true)) { risks.push('YOL_YOK'); score += 25 }
  if (!toBool(input.imarVarMi, false)) { risks.push('IMAR_YOK'); score += 20 }
  if (String(input.tapuTuru ?? '').toLowerCase().includes('hisseli')) { risks.push('HISSELI_TAPU'); score += 15 }
  if (String(input.mevcutNitelik ?? '').toLowerCase().includes('tarla')) { risks.push('NITELIK_TARLA'); score += 15 }
  if (toBool(input.imarBekliyorMu, false)) { risks.push('IMAR_BEKLIYOR'); score += 10 }
  if (toBool(input.yolaTerkGerekiyorMu, false)) { risks.push('YOLA_TERK_GEREKIYOR'); score += 15 }
  return { riskTurleri: risks, riskSkoru: Math.min(100, score) }
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const r = await prisma.cadastreProcess.findUnique({
      where: { id },
      include: {
        property: true,
        malikCari: { select: { id: true, name: true, phone: true, vknTckn: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true, email: true } },
        documents: { orderBy: { versionNumber: 'desc' } },
        expenses: { include: { account: { select: { id: true, name: true } } } },
      },
    })
    if (!r) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    return NextResponse.json({
      ...r,
      yuzolcumu: r.yuzolcumu != null ? Number(r.yuzolcumu) : null,
      yolaCephesi: r.yolaCephesi != null ? Number(r.yolaCephesi) : null,
      taks: r.taks != null ? Number(r.taks) : null,
      kaks: r.kaks != null ? Number(r.kaks) : null,
      emsal: r.emsal != null ? Number(r.emsal) : null,
      expenses: r.expenses.map((e) => ({ ...e, tutar: Number(e.tutar) })),
    })
  } catch (error) {
    console.error('Kadastro get error:', error)
    return NextResponse.json({ error: 'Kayıt alınamadı' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const existing = await prisma.cadastreProcess.findUnique({ where: { id } })
    if (!existing) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const data: Record<string, unknown> = {}

    const dateFields = ['belediyeOnayTarihi', 'olcumTarihi', 'kadastroBasvuruTarihi']
    const numFields = ['yuzolcumu', 'yolaCephesi', 'taks', 'kaks', 'katIzni', 'emsal']
    const boolFields = ['yoluVarMi', 'fiiliYolVarMi', 'yolAcilmasiGerekliMi', 'yolaTerkGerekiyorMu', 'imarVarMi', 'imarBekliyorMu', 'nitelikSurecBaslatildiMi']

    for (const [key, v] of Object.entries(body)) {
      if (v === undefined) continue
      if (dateFields.includes(key)) data[key] = toDate(v)
      else if (numFields.includes(key)) data[key] = toNum(v)
      else if (boolFields.includes(key)) data[key] = v == null ? null : toBool(v)
      else if (key === 'status' && STATUS_LIST.includes(v as (typeof STATUS_LIST)[number])) data[key] = v
      else if (key === 'islemTuru' && ISLEM_TURU_LIST.includes(v as (typeof ISLEM_TURU_LIST)[number])) data[key] = v
      else if (['assignedUserId', 'malikCariId', 'linkedAttributeChangeId'].includes(key)) data[key] = v ? String(v) : null
      else if (key === 'riskSkoru') data[key] = Math.max(0, Math.min(100, Number(v) || 0))
      else if (key === 'riskTurleri') data[key] = Array.isArray(v) ? v : []
      else if (typeof v === 'string') data[key] = v
    }

    const recalc = calcRisk({
      yoluVarMi: body.yoluVarMi ?? existing.yoluVarMi,
      imarVarMi: body.imarVarMi ?? existing.imarVarMi,
      tapuTuru: body.tapuTuru ?? existing.tapuTuru,
      mevcutNitelik: body.mevcutNitelik ?? existing.mevcutNitelik,
      imarBekliyorMu: body.imarBekliyorMu ?? existing.imarBekliyorMu,
      yolaTerkGerekiyorMu: body.yolaTerkGerekiyorMu ?? existing.yolaTerkGerekiyorMu,
    })
    data.riskTurleri = recalc.riskTurleri
    data.riskSkoru = recalc.riskSkoru

    const updated = await prisma.cadastreProcess.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Kadastro update error:', error)
    return NextResponse.json({ error: 'Kayıt güncellenemedi' }, { status: 500 })
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await prisma.cadastreProcess.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Kadastro delete error:', error)
    return NextResponse.json({ error: 'Kayıt silinemedi' }, { status: 500 })
  }
}
