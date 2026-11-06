import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { generateShowingReportPdf, loadShowingReportProperty, type ShowingReportInput } from '@/lib/property-showing-report-pdf'

export const runtime = 'nodejs'

const LIMITS: Record<keyof ShowingReportInput, number> = {
  visitorName: 120,
  visitorPhone: 40,
  comments: 1500,
  weaknesses: 1500,
  offerPrice: 40,
  offerCurrency: 8,
  showingDate: 20,
  advisorName: 120,
}

function clean(body: unknown): ShowingReportInput {
  const src = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const out: ShowingReportInput = {}
  for (const key of Object.keys(LIMITS) as (keyof ShowingReportInput)[]) {
    const v = src[key]
    if (typeof v === 'string' && v.trim()) out[key] = v.trim().slice(0, LIMITS[key])
  }
  return out
}

async function respond(req: NextRequest, id: string, input: ShowingReportInput) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'İlan görüntüleme yetkiniz yok' }, { status: 403 })
  const property = await loadShowingReportProperty(id)
  if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
  const advisorName = input.advisorName || [member.firstName, member.lastName].filter(Boolean).join(' ') || member.email
  try {
    const pdf = await generateShowingReportPdf(property, { ...input, advisorName })
    const filename = `gosterim-yorum-belgesi-${id.slice(-8)}.pdf`
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${filename}"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error('Showing report PDF error:', error)
    return NextResponse.json({ error: 'Belge oluşturulamadı' }, { status: 500 })
  }
}

/** Boş (elle doldurulacak) belge. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return respond(req, id, {})
}

/** Yorum, eksik yönler, müşteri ve teklif bilgileri doldurulmuş belge. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.json().catch(() => null)
  return respond(req, id, clean(body))
}
