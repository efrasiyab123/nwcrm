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

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const propertyId = searchParams.get('propertyId')
    const status = searchParams.get('status')
    const islemTuru = searchParams.get('islemTuru')
    const q = searchParams.get('q')?.trim()
    const sort = searchParams.get('sort') || 'created_desc'

    const where: Record<string, unknown> = {}
    if (propertyId) where.propertyId = propertyId
    if (status && STATUS_LIST.includes(status as (typeof STATUS_LIST)[number])) where.status = status
    if (islemTuru && ISLEM_TURU_LIST.includes(islemTuru as (typeof ISLEM_TURU_LIST)[number])) where.islemTuru = islemTuru
    if (q) {
      where.OR = [
        { property: { title: { contains: q, mode: 'insensitive' } } },
        { dosyaNo: { contains: q, mode: 'insensitive' } },
        { ada: { contains: q, mode: 'insensitive' } },
        { parsel: { contains: q, mode: 'insensitive' } },
        { il: { contains: q, mode: 'insensitive' } },
        { ilce: { contains: q, mode: 'insensitive' } },
      ]
    }

    type Order = { createdAt?: 'asc' | 'desc'; kadastroBasvuruTarihi?: 'asc' | 'desc'; olcumTarihi?: 'asc' | 'desc' }
    let orderBy: Order[] = [{ createdAt: 'desc' }]
    if (sort === 'basvuru_desc') orderBy = [{ kadastroBasvuruTarihi: 'desc' }]
    else if (sort === 'basvuru_asc') orderBy = [{ kadastroBasvuruTarihi: 'asc' }]
    else if (sort === 'olcum_desc') orderBy = [{ olcumTarihi: 'desc' }]

    const list = await prisma.cadastreProcess.findMany({
      where,
      orderBy,
      include: {
        property: { select: { id: true, title: true } },
        malikCari: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, firstName: true, lastName: true } },
        documents: { where: { isActiveVersion: true }, take: 1 },
        expenses: { select: { id: true, tutar: true } },
      },
    })

    const out = list.map((r) => ({
      ...r,
      totalExpense: r.expenses.reduce((s, e) => s + Number(e.tutar), 0),
      hasDocument: r.documents.length > 0,
      yuzolcumu: r.yuzolcumu != null ? Number(r.yuzolcumu) : null,
      yolaCephesi: r.yolaCephesi != null ? Number(r.yolaCephesi) : null,
      taks: r.taks != null ? Number(r.taks) : null,
      kaks: r.kaks != null ? Number(r.kaks) : null,
      emsal: r.emsal != null ? Number(r.emsal) : null,
    }))
    return NextResponse.json(out)
  } catch (error) {
    console.error('Kadastro list error:', error)
    return NextResponse.json({ error: 'Liste alınamadı' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    if (!body.propertyId) return NextResponse.json({ error: 'Taşınmaz zorunludur' }, { status: 400 })

    const y = new Date().getFullYear()
    const yearStart = new Date(y, 0, 1)
    const yearEnd = new Date(y, 11, 31, 23, 59, 59)
    const count = await prisma.cadastreProcess.count({ where: { createdAt: { gte: yearStart, lte: yearEnd } } })
    const kadastroDosyaNo = `KDS-${y}-${String(count + 1).padStart(4, '0')}`
    const risk = calcRisk(body)

    const created = await prisma.cadastreProcess.create({
      data: {
        kadastroDosyaNo,
        propertyId: String(body.propertyId),
        islemTuru: ISLEM_TURU_LIST.includes(body.islemTuru) ? body.islemTuru : 'DIGER',
        status: STATUS_LIST.includes(body.status) ? body.status : 'DRAFT',
        assignedUserId: body.assignedUserId ? String(body.assignedUserId) : null,
        malikCariId: body.malikCariId ? String(body.malikCariId) : null,
        il: body.il ? String(body.il) : null,
        ilce: body.ilce ? String(body.ilce) : null,
        mahalle: body.mahalle ? String(body.mahalle) : null,
        ada: body.ada ? String(body.ada) : null,
        parsel: body.parsel ? String(body.parsel) : null,
        yuzolcumu: toNum(body.yuzolcumu),
        mevcutNitelik: body.mevcutNitelik ? String(body.mevcutNitelik) : null,
        tapuTuru: body.tapuTuru ? String(body.tapuTuru) : null,
        yoluVarMi: toBool(body.yoluVarMi, true),
        yolaCephesi: toNum(body.yolaCephesi),
        kadastroYolDurumuAciklama: body.kadastroYolDurumuAciklama ? String(body.kadastroYolDurumuAciklama) : null,
        fiiliYolVarMi: body.fiiliYolVarMi == null ? null : toBool(body.fiiliYolVarMi, true),
        yolAcilmasiGerekliMi: toBool(body.yolAcilmasiGerekliMi, false),
        yolaTerkGerekiyorMu: toBool(body.yolaTerkGerekiyorMu, false),
        imarVarMi: body.imarVarMi == null ? null : toBool(body.imarVarMi, false),
        imarTuru: body.imarTuru ? String(body.imarTuru) : null,
        taks: toNum(body.taks),
        kaks: toNum(body.kaks),
        katIzni: toNum(body.katIzni),
        emsal: toNum(body.emsal),
        belediyeOnayTarihi: toDate(body.belediyeOnayTarihi),
        imarBekliyorMu: toBool(body.imarBekliyorMu, false),
        nitelikMevcut: body.nitelikMevcut ? String(body.nitelikMevcut) : null,
        nitelikPlanlanan: body.nitelikPlanlanan ? String(body.nitelikPlanlanan) : null,
        degisimSebebi: body.degisimSebebi ? String(body.degisimSebebi) : null,
        nitelikSurecBaslatildiMi: toBool(body.nitelikSurecBaslatildiMi, false),
        linkedAttributeChangeId: body.linkedAttributeChangeId ? String(body.linkedAttributeChangeId) : null,
        haritaMuhendisi: body.haritaMuhendisi ? String(body.haritaMuhendisi) : null,
        dosyaNo: body.dosyaNo ? String(body.dosyaNo) : null,
        olcumTarihi: toDate(body.olcumTarihi),
        kadastroBasvuruTarihi: toDate(body.kadastroBasvuruTarihi),
        kurum: body.kurum ? String(body.kurum) : null,
        riskTurleri: risk.riskTurleri,
        riskSkoru: risk.riskSkoru,
        notes: body.notes ? String(body.notes) : null,
      },
    })
    return NextResponse.json(created, { status: 201 })
  } catch (error) {
    console.error('Kadastro create error:', error)
    return NextResponse.json({ error: 'Kayıt oluşturulamadı' }, { status: 500 })
  }
}
