import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { unlink } from 'fs/promises'
import { resolvePrivateValuationFilePath } from '@/lib/private-valuation-uploads'

/** Belge açıklaması / sıra güncelle */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const body = (await req.json().catch(() => ({}))) as { caption?: string; sortOrder?: number }
    const existing = await prisma.privateValuationDocument.findUnique({
      where: { id: documentId },
      omit: { fileData: true },
    })
    if (!existing) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })

    const data: { caption?: string | null; sortOrder?: number } = {}
    if (body.caption !== undefined) {
      data.caption = String(body.caption).trim() || null
    }
    if (body.sortOrder !== undefined && Number.isFinite(body.sortOrder)) {
      data.sortOrder = Math.round(body.sortOrder)
    }

    const updated = await prisma.privateValuationDocument.update({
      where: { id: documentId },
      data,
      omit: { fileData: true },
    })

    return NextResponse.json({
      id: updated.id,
      caption: updated.caption,
      sortOrder: updated.sortOrder,
    })
  } catch (error) {
    console.error('Private valuation document patch error:', error)
    return NextResponse.json({ error: 'Belge güncellenemedi' }, { status: 500 })
  }
}

/** Belge sil */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await params
    const existing = await prisma.privateValuationDocument.findUnique({
      where: { id: documentId },
      omit: { fileData: true },
    })
    if (!existing) return NextResponse.json({ error: 'Belge bulunamadı' }, { status: 404 })
    if (existing.documentType === 'PDF_REPORT') {
      return NextResponse.json({ error: 'Rapor PDF kayıtları buradan silinemez' }, { status: 400 })
    }

    const absolutePath = resolvePrivateValuationFilePath(existing.filePath)
    if (absolutePath) {
      try {
        await unlink(absolutePath)
      } catch {
        /* dosya zaten yok */
      }
    }

    await prisma.privateValuationDocument.delete({ where: { id: documentId } })
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error('Private valuation document delete error:', error)
    return NextResponse.json({ error: 'Belge silinemedi' }, { status: 500 })
  }
}
