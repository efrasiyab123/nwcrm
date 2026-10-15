import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess } from '@/lib/access-control'
import { customerOfficeWhere } from '@/lib/office-scope'
import { generateBrandedDocumentPdf } from '@/lib/sale-agreement-pdf'
import { showingSections, type ShowingProperty } from '@/lib/showing-certificate'

export const runtime = 'nodejs'

// Signed showing certificate as PDF, only for staff who can see the customer.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const { id } = await params
  const c = await prisma.showingCertificate.findFirst({
    where: { id, customer: customerOfficeWhere(member) },
    include: { createdBy: { select: { firstName: true, lastName: true, email: true, office: { select: { name: true } } } } },
  })
  if (!c) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
  const advisorName = [c.createdBy.firstName, c.createdBy.lastName].filter(Boolean).join(' ') || c.createdBy.email
  const pdf = await generateBrandedDocumentPdf(
    'Yer Gösterme Belgesi',
    showingSections({
      number: c.number,
      showingAt: c.showingAt,
      officeName: c.createdBy.office?.name || 'Merkez',
      advisorName,
      customerName: c.customerName,
      customerTc: c.customerTc,
      customerPhone: c.customerPhone,
      serviceFee: c.serviceFee,
      notes: c.notes,
      properties: c.properties as ShowingProperty[],
    }),
    [
      { label: 'MÜŞTERİ', name: c.customerName, tc: c.customerTc, signature: Buffer.from(c.customerSignature) },
      { label: 'EMLAK DANIŞMANI', name: advisorName, tc: '', signature: c.advisorSignature ? Buffer.from(c.advisorSignature) : null },
    ],
  )
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${c.number}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
