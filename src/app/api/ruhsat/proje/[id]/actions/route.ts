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

async function refreshMissing(projectId: string) {
  const rec = await prisma.contractorProject.findUnique({
    where: { id: projectId },
    include: { documents: { select: { category: true } } },
  })
  if (!rec) return
  const missing = calcMissingDocCount(rec.contractType, rec.powerOfAttorneyStatus, rec.documents.map((d) => d.category))
  await prisma.contractorProject.update({ where: { id: projectId }, data: { missingDocCount: missing } })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = String(body?.action || '')
    const rec = await prisma.contractorProject.findUnique({ where: { id } })
    if (!rec) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 })

    if (action === 'ADD_EVENT') {
      const eventType = body?.eventType ? String(body.eventType) : 'STATUS_CHANGED'
      const actorName = body?.actorName ? String(body.actorName) : null
      const note = body?.note ? String(body.note) : null
      const eventDate = body?.eventDate ? new Date(String(body.eventDate)) : new Date()
      const event = await prisma.contractorProjectEvent.create({
        data: { projectId: id, eventType, actorName, note, eventDate, documentId: body?.documentId ? String(body.documentId) : null },
      })
      return NextResponse.json(event, { status: 201 })
    }

    if (action === 'SET_STATUS') {
      const status = String(body?.status || '')
      if (!status) return NextResponse.json({ error: 'Durum zorunlu' }, { status: 400 })
      if (status === 'COMPLETED') {
        const docs = await prisma.contractorProjectDocument.findMany({ where: { projectId: id }, select: { category: true } })
        const missing = calcMissingDocCount(rec.contractType, rec.powerOfAttorneyStatus, docs.map((x) => x.category))
        if (missing > 0) return NextResponse.json({ error: 'Tamamlandı için zorunlu belge şartları sağlanmalı' }, { status: 400 })
      }
      const updated = await prisma.contractorProject.update({
        where: { id },
        data: { status },
      })
      await prisma.contractorProjectEvent.create({
        data: {
          projectId: id,
          eventType: 'STATUS_CHANGED',
          eventDate: new Date(),
          actorName: body?.actorName ? String(body.actorName) : null,
          note: body?.note ? String(body.note) : `Durum değişti: ${status}`,
        },
      })
      return NextResponse.json(updated)
    }

    if (action === 'SET_VEKALET') {
      const powerOfAttorneyStatus = String(body?.powerOfAttorneyStatus || '')
      if (!powerOfAttorneyStatus) return NextResponse.json({ error: 'Vekalet durumu zorunlu' }, { status: 400 })
      const updated = await prisma.contractorProject.update({
        where: { id },
        data: { powerOfAttorneyStatus },
      })
      await prisma.contractorProjectEvent.create({
        data: { projectId: id, eventType: 'POWER_OF_ATTORNEY_ADDED', eventDate: new Date(), actorName: body?.actorName ? String(body.actorName) : null, note: body?.note ? String(body.note) : `Vekalet durumu: ${powerOfAttorneyStatus}` },
      })
      await refreshMissing(id)
      return NextResponse.json(updated)
    }

    if (action === 'SET_INVOICE_STATUS') {
      const invoiceVoucherStatus = String(body?.invoiceVoucherStatus || '')
      if (!invoiceVoucherStatus) return NextResponse.json({ error: 'Fatura/Gider durumu zorunlu' }, { status: 400 })
      const updated = await prisma.contractorProject.update({
        where: { id },
        data: { invoiceVoucherStatus },
      })
      await prisma.contractorProjectEvent.create({
        data: { projectId: id, eventType: 'INVOICE_UPDATED', eventDate: new Date(), actorName: body?.actorName ? String(body.actorName) : null, note: body?.note ? String(body.note) : `Fatura/Gider durumu: ${invoiceVoucherStatus}` },
      })
      await refreshMissing(id)
      return NextResponse.json(updated)
    }

    if (action === 'SET_FINANCE') {
      const updated = await prisma.contractorProject.update({
        where: { id },
        data: {
          shareOwnerPct: body?.shareOwnerPct != null ? Number(body.shareOwnerPct) : rec.shareOwnerPct,
          shareContractorPct: body?.shareContractorPct != null ? Number(body.shareContractorPct) : rec.shareContractorPct,
          independentSectionCount: body?.independentSectionCount != null ? Number(body.independentSectionCount) : rec.independentSectionCount,
          paymentNotes: body?.paymentNotes !== undefined ? (body.paymentNotes ? String(body.paymentNotes) : null) : rec.paymentNotes,
        },
      })
      return NextResponse.json(updated)
    }

    return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 })
  } catch (error) {
    console.error('Ruhsat proje action error:', error)
    return NextResponse.json({ error: 'İşlem başarısız' }, { status: 500 })
  }
}
