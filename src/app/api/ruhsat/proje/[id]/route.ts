import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

function calcMissingDocCount(contractType: string, powerStatus: string, categories: string[]) {
  const set = new Set(categories)
  let missing = 0
  if (!set.has('CONTRACT_SIGNED')) missing += 1
  if (!['HAS', 'NONE', 'EXPIRED'].includes(powerStatus)) missing += 1
  if (contractType === 'KAT_KARSILIGI') {
    if (!set.has('LAND_INVOICE') && !set.has('EXPENSE_VOUCHER')) missing += 1
  }
  return missing
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const rec = await prisma.contractorProject.findUnique({
      where: { id },
      include: {
        ownerCustomer: { select: { id: true, adSoyad: true, telefon: true, email: true } },
        contractorCari: { select: { id: true, name: true, phone: true, email: true } },
        property: { select: { id: true, title: true, address: true } },
        documents: { orderBy: { uploadedAt: 'desc' } },
        events: { orderBy: { eventDate: 'desc' } },
      },
    })
    if (!rec) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 })

    const missing = calcMissingDocCount(rec.contractType, rec.powerOfAttorneyStatus, rec.documents.map((x) => x.category))
    return NextResponse.json({
      id: rec.id,
      projeAdi: rec.projectName,
      kapsam: rec.scope,
      adaParsel: rec.parcelInfo || '',
      tasinmaz: rec.property?.title || '—',
      arsaSahibi: rec.ownerCustomer,
      muteahhit: rec.contractorCari,
      sozlesmeTuru: rec.contractType,
      durum: rec.status,
      sorumlu: rec.responsibleName,
      sozlesmeTarihi: rec.contractDate,
      vekaletDurumu: rec.powerOfAttorneyStatus,
      faturaDurumu: rec.invoiceVoucherStatus,
      eksikBelgeSayisi: missing,
      finans: {
        arsaSahibiPay: rec.shareOwnerPct == null ? null : Number(rec.shareOwnerPct),
        muteahhitPay: rec.shareContractorPct == null ? null : Number(rec.shareContractorPct),
        bagimsizBolumSayisi: rec.independentSectionCount,
        odemeNotlari: rec.paymentNotes || '',
      },
      belgeler: rec.documents.map((d) => ({
        id: d.id,
        kategori: d.category,
        altTur: d.subType,
        dosya: d.originalFileName,
        uploadedAt: d.uploadedAt,
        yukleyen: d.uploadedBy || '—',
        not: d.note || '',
      })),
      timeline: rec.events.map((e) => ({
        id: e.id,
        type: e.eventType,
        date: e.eventDate,
        actor: e.actorName || '—',
        note: e.note || '',
        documentId: e.documentId,
      })),
      note: rec.note || '',
      updatedAt: rec.updatedAt,
    })
  } catch (error) {
    console.error('Ruhsat proje detail error:', error)
    return NextResponse.json({ error: 'Detay alınamadı' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const rec = await prisma.contractorProject.findUnique({ where: { id } })
    if (!rec) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 })

    const data: Record<string, unknown> = {}
    if (body?.projectName !== undefined) data.projectName = String(body.projectName)
    if (body?.scope !== undefined) data.scope = body.scope === 'customer' ? 'customer' : 'portfolio'
    if (body?.propertyId !== undefined) data.propertyId = body.propertyId ? String(body.propertyId) : null
    if (body?.parcelInfo !== undefined) data.parcelInfo = body.parcelInfo ? String(body.parcelInfo) : null
    if (body?.ownerCustomerId !== undefined) data.ownerCustomerId = body.ownerCustomerId ? String(body.ownerCustomerId) : null
    if (body?.contractorCariId !== undefined) data.contractorCariId = body.contractorCariId ? String(body.contractorCariId) : null
    if (body?.contractType !== undefined) data.contractType = String(body.contractType)
    if (body?.status !== undefined) data.status = String(body.status)
    if (body?.contractDate !== undefined) data.contractDate = body.contractDate ? new Date(String(body.contractDate)) : null
    if (body?.powerOfAttorneyStatus !== undefined) data.powerOfAttorneyStatus = String(body.powerOfAttorneyStatus)
    if (body?.invoiceVoucherStatus !== undefined) data.invoiceVoucherStatus = String(body.invoiceVoucherStatus)
    if (body?.responsibleName !== undefined) data.responsibleName = body.responsibleName ? String(body.responsibleName) : null
    if (body?.note !== undefined) data.note = body.note ? String(body.note) : null
    if (body?.shareOwnerPct !== undefined) data.shareOwnerPct = body.shareOwnerPct != null ? Number(body.shareOwnerPct) : null
    if (body?.shareContractorPct !== undefined) data.shareContractorPct = body.shareContractorPct != null ? Number(body.shareContractorPct) : null
    if (body?.independentSectionCount !== undefined) data.independentSectionCount = body.independentSectionCount != null ? Number(body.independentSectionCount) : null
    if (body?.paymentNotes !== undefined) data.paymentNotes = body.paymentNotes ? String(body.paymentNotes) : null

    const updated = await prisma.contractorProject.update({ where: { id }, data })
    return NextResponse.json(updated)
  } catch (error) {
    console.error('Ruhsat proje update error:', error)
    return NextResponse.json({ error: 'Güncelleme başarısız' }, { status: 500 })
  }
}
