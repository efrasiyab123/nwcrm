import { NextRequest, NextResponse } from 'next/server'
import { generateAndStorePrivateValuationPdf } from '@/lib/private-valuation-pdf-generate'

export const maxDuration = 120
export const dynamic = 'force-dynamic'

/** Form verilerinden SPK rapor PDF üret ve kaydet */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const generated = await generateAndStorePrivateValuationPdf(id)
    return NextResponse.json({
      id: generated.documentId,
      versionNumber: generated.versionNumber,
      originalFileName: generated.originalFileName,
      downloadUrl: `/api/ekspertiz/private-valuations/documents/${generated.documentId}/download`,
    })
  } catch (error) {
    console.error('Private valuation PDF generate error:', error)
    const message = error instanceof Error ? error.message : 'Bilinmeyen hata'
    const status = message === 'Rapor bulunamadı' ? 404 : 500
    return NextResponse.json({ error: `PDF oluşturulamadı: ${message}` }, { status })
  }
}
