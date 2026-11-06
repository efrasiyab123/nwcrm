import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { generateShowingReportPdf, loadShowingReportProperty } from '@/lib/property-showing-report-pdf'

export const runtime = 'nodejs'

/**
 * Boş (elle doldurulacak) 2 sayfalık gösterim formu. Müşteriye broşür olarak verilir;
 * doldurulan form sonra "Değerlendirme Gir" ile sisteme işlenir (/api/properties/[id]/showing-feedbacks).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'İlan görüntüleme yetkiniz yok' }, { status: 403 })
  const { id } = await params
  const property = await loadShowingReportProperty(id)
  if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
  try {
    // Boş form: danışman adı da elle yazılır (formu basan kişinin adı otomatik gelmez).
    const pdf = await generateShowingReportPdf(property, {})
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="gosterim-formu-${id.slice(-8)}.pdf"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error('Showing report PDF error:', error)
    return NextResponse.json({ error: 'Belge oluşturulamadı' }, { status: 500 })
  }
}
