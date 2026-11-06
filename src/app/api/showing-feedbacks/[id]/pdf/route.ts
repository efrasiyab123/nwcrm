import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { generateShowingReportPdf, loadShowingReportProperty } from '@/lib/property-showing-report-pdf'
import { showingFeedbackOfficeWhere } from '@/lib/showing-feedback'

export const runtime = 'nodejs'

const amountText = (d: { toString(): string } | null) => (d == null ? '' : String(Math.round(Number(d))))

/** Sisteme girilmiş değerlendirmenin dolu A4 PDF'i. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  const { id } = await params
  const fb = await prisma.showingFeedback.findFirst({
    where: { id, ...showingFeedbackOfficeWhere(member) },
    include: { createdBy: { select: { firstName: true, lastName: true, email: true } } },
  })
  if (!fb) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
  const property = await loadShowingReportProperty(fb.propertyId)
  if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
  const advisorName = fb.createdBy ? [fb.createdBy.firstName, fb.createdBy.lastName].filter(Boolean).join(' ') || fb.createdBy.email : ''
  try {
    const pdf = await generateShowingReportPdf(property, {
      visitorName: fb.visitorName,
      visitorPhone: fb.visitorPhone,
      comments: fb.comments,
      weaknesses: fb.weaknesses,
      offerPrice: amountText(fb.offerPrice),
      offerCurrency: fb.offerCurrency,
      showingDate: fb.showingDate.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' }),
      advisorName,
      paymentMethods: fb.paymentMethods,
      downPayment: amountText(fb.downPayment),
      termMonths: fb.termMonths == null ? '' : String(fb.termMonths),
      monthlyInstallment: amountText(fb.monthlyInstallment),
      purchaseTimeline: fb.purchaseTimeline,
      exchangeType: fb.exchangeType,
      exchangeDetails: fb.exchangeDetails,
      exchangeValue: amountText(fb.exchangeValue),
      notes: fb.notes,
    })
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="gosterim-degerlendirmesi-${id.slice(-8)}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error('Showing feedback PDF error:', error)
    return NextResponse.json({ error: 'Belge oluşturulamadı' }, { status: 500 })
  }
}
