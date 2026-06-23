import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Belge açıklaması (fotoğraf alt yazısı) güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const body = (await req.json().catch(() => ({}))) as { caption?: string }
    const existing = await prisma.privateValuationDocument.findUnique({ where: { id: documentId } })
    if (!existing) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })

    const caption =
      body.caption === undefined ? existing.caption : String(body.caption).trim() || null

    const updated = await prisma.privateValuationDocument.update({
      where: { id: documentId },
      data: { caption },
    })

    return NextResponse.json({
      id: updated.id,
      caption: updated.caption,
    })
  } catch (error) {
    console.error('Private valuation document patch error:', error)
    return NextResponse.json({ error: 'Belge güncellenemedi' }, { status: 500 })
  }
}
