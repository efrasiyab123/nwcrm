import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const report = await prisma.inspectionPublicReport.findUnique({
      where: { publicSlug: slug },
      select: { jsonPayload: true, generatedAt: true },
    })
    if (!report) return NextResponse.json({ error: 'Rapor bulunamadı' }, { status: 404 })
    return NextResponse.json({
      payload: report.jsonPayload,
      generatedAt: report.generatedAt,
    })
  } catch (error) {
    console.error('Public report GET error:', error)
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 })
  }
}
