import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

/** Sözleşme belgeleri listesi */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const list = await prisma.contractDocument.findMany({
      where: { contractId: id },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json(list)
  } catch (error) {
    console.error('Contract documents list error:', error)
    return NextResponse.json({ error: 'Belgeler alınamadı' }, { status: 500 })
  }
}

/** Sözleşmeye belge ekle (path: /uploads/xxx.pdf, originalName) */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const contract = await prisma.contract.findUnique({ where: { id } })
    if (!contract) return NextResponse.json({ error: 'Sözleşme bulunamadı' }, { status: 404 })

    const body = await req.json().catch(() => ({}))
    const { path: filePath, originalName } = body as { path?: string; originalName?: string }
    if (!filePath?.trim()) return NextResponse.json({ error: 'path zorunlu' }, { status: 400 })

    const doc = await prisma.contractDocument.create({
      data: {
        contractId: id,
        path: filePath.startsWith('/') ? filePath : `/${filePath}`,
        originalName: originalName?.trim() || null,
      },
    })
    return NextResponse.json(doc)
  } catch (error) {
    console.error('Contract document add error:', error)
    return NextResponse.json({ error: 'Belge eklenemedi' }, { status: 500 })
  }
}
