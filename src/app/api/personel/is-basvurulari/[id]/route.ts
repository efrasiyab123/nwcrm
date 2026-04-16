import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

type RouteContext = {
  params: Promise<{ id: string }>
}

function isMissingTable(error: unknown) {
  const text = String(error).toLowerCase()
  return text.includes('42p01') || text.includes('cvsubmission')
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const body = (await req.json().catch(() => ({}))) as { status?: string; reviewNote?: string | null }
    const status = String(body.status || '').trim().toUpperCase()
    const reviewNote = body.reviewNote ? String(body.reviewNote).trim() : null

    if (!id) return NextResponse.json({ error: 'Kayıt id zorunlu.' }, { status: 400 })
    if (!status) return NextResponse.json({ error: 'Durum zorunlu.' }, { status: 400 })

    await prisma.$executeRawUnsafe(
      `UPDATE "CvSubmission"
       SET "status" = $1,
           "reviewNote" = $2,
           "reviewedAt" = CURRENT_TIMESTAMP,
           "updatedAt" = CURRENT_TIMESTAMP
       WHERE "id" = $3`,
      status,
      reviewNote,
      id
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('CV submission update error:', error)
    if (isMissingTable(error)) {
      return NextResponse.json({ error: 'CvSubmission tablosu bulunamadı.' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Başvuru güncellenemedi.' }, { status: 500 })
  }
}

export async function DELETE(_: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    if (!id) return NextResponse.json({ error: 'Kayıt id zorunlu.' }, { status: 400 })

    await prisma.$executeRawUnsafe(`DELETE FROM "CvSubmission" WHERE "id" = $1`, id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('CV submission delete error:', error)
    if (isMissingTable(error)) {
      return NextResponse.json({ error: 'CvSubmission tablosu bulunamadı.' }, { status: 404 })
    }
    return NextResponse.json({ error: 'Başvuru silinemedi.' }, { status: 500 })
  }
}
