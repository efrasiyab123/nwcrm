import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Belge sırasını tek istekte kaydet (fotoğraf ↑↓) */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: requestId } = await params
    const body = (await req.json().catch(() => ({}))) as {
      documentType?: string
      orderedIds?: string[]
    }

    const documentType = body.documentType?.trim()
    const orderedIds = Array.isArray(body.orderedIds)
      ? body.orderedIds.filter((x): x is string => typeof x === 'string' && x.length > 0)
      : []

    if (!documentType) {
      return NextResponse.json({ error: 'Belge türü gerekli' }, { status: 400 })
    }
    if (orderedIds.length === 0) {
      return NextResponse.json({ error: 'Sıralı id listesi gerekli' }, { status: 400 })
    }

    const existing = await prisma.privateValuationDocument.findMany({
      where: { requestId, documentType },
      select: { id: true },
    })

    const existingIds = new Set(existing.map((d) => d.id))
    if (orderedIds.length !== existing.length) {
      return NextResponse.json({ error: 'Tüm belgeler sıralamaya dahil edilmeli' }, { status: 400 })
    }
    for (const docId of orderedIds) {
      if (!existingIds.has(docId)) {
        return NextResponse.json({ error: 'Geçersiz belge id' }, { status: 400 })
      }
    }

    await prisma.$transaction(
      orderedIds.map((docId, index) =>
        prisma.privateValuationDocument.update({
          where: { id: docId },
          data: { sortOrder: index },
        })
      )
    )

    return NextResponse.json({ ok: true, count: orderedIds.length })
  } catch (error) {
    console.error('Private valuation document reorder error:', error)
    return NextResponse.json({ error: 'Sıra kaydedilemedi' }, { status: 500 })
  }
}
