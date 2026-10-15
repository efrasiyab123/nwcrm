import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { certificateNumber, validateShowing } from '@/lib/showing-certificate'
import { lockCustomer, newId } from '@/lib/customer-quick-actions'
import type { TimelineEntry } from '@/app/(admin)/customers/add/types/talep'

// Showing certificates for one customer. Customer/office scope is enforced by src/proxy.ts.

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAccess(req))) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const { id } = await params
  const items = await prisma.showingCertificate.findMany({
    where: { customerId: id },
    orderBy: { showingAt: 'desc' },
    select: { id: true, number: true, showingAt: true, properties: true, serviceFee: true, createdBy: { select: { firstName: true, lastName: true } } },
  })
  return NextResponse.json({ items })
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const { id } = await params
  let input
  try {
    input = validateShowing(await req.json().catch(() => null))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz bilgi' }, { status: 400 })
  }
  // Listings are network-wide, so any active listing may be shown.
  const properties = await prisma.property.findMany({
    where: { id: { in: input.propertyIds }, deletedAt: null },
    select: { id: true, title: true, address: true, neighborhood: true, district: true, city: true, price: true, currency: true },
  })
  if (properties.length !== input.propertyIds.length) return NextResponse.json({ error: 'Seçilen ilanlardan biri bulunamadı' }, { status: 400 })
  const snapshot = properties.map((p) => ({
    id: p.id,
    title: p.title,
    address: [p.address, p.neighborhood, p.district, p.city].filter(Boolean).join(', '),
    parcel: '',
    price: p.price == null ? '' : new Intl.NumberFormat('tr-TR', { style: 'currency', currency: p.currency || 'TRY', maximumFractionDigits: 0 }).format(p.price),
  }))

  const created = await prisma.$transaction(async (tx) => {
    const customer = await lockCustomer(tx, id)
    if (!customer) return null
    const contact = await tx.customer.findUnique({ where: { id }, select: { telefon: true, tcNo: true } })
    // Numbers are sequential per year across the network.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823760)`
    const year = new Date().getFullYear()
    const sequence = (await tx.showingCertificate.count({ where: { number: { startsWith: `YG-${year}-` } } })) + 1
    const meeting = await tx.crmMeeting.create({
      data: {
        customerId: id,
        actorId: member.id,
        kind: 'VISIT',
        occurredAt: input.showingAt,
        notes: `Yer gösterme belgesi ${certificateNumber(year, sequence)}${input.notes ? ` · ${input.notes}` : ''}`,
        properties: { create: input.propertyIds.map((propertyId) => ({ propertyId, outcome: 'UNDECIDED' })) },
      },
      select: { id: true },
    })
    const certificate = await tx.showingCertificate.create({
      data: {
        number: certificateNumber(year, sequence),
        officeId: member.officeId,
        customerId: id,
        createdById: member.id,
        meetingId: meeting.id,
        showingAt: input.showingAt,
        propertyIds: input.propertyIds,
        properties: snapshot,
        customerName: customer.adSoyad,
        customerTc: input.customerTc || contact?.tcNo || '',
        customerPhone: contact?.telefon || '',
        serviceFee: input.serviceFee,
        notes: input.notes,
        customerSignature: new Uint8Array(input.customerSignature),
        advisorSignature: input.advisorSignature ? new Uint8Array(input.advisorSignature) : null,
      },
      select: { id: true, number: true },
    })
    const timeline = Array.isArray(customer.timeline) ? (customer.timeline as TimelineEntry[]) : []
    const author = [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email
    const entry: TimelineEntry = {
      id: newId('not'),
      time: input.showingAt.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }),
      date: input.showingAt.toISOString().slice(0, 10),
      text: `Yer gösterildi (${certificate.number}): ${snapshot.map((p) => p.title).join(', ')} — ${author}`,
      createdAt: Date.now(),
    }
    await tx.customer.update({ where: { id }, data: { timeline: [...timeline, entry] } })
    await tx.personnelActionLog.create({
      data: { userId: member.id, action: 'SHOWING_CERTIFICATE_CREATED', entityType: 'CUSTOMER', entityId: id, entityLabel: customer.adSoyad, payload: { certificateId: certificate.id, number: certificate.number, propertyIds: input.propertyIds } },
    })
    return certificate
  })
  if (!created) return NextResponse.json({ error: 'Müşteri bulunamadı' }, { status: 404 })
  return NextResponse.json({ certificate: created }, { status: 201 })
}
