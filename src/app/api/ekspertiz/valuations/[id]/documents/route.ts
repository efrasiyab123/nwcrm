import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const VALUATION_UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'valuations')
const MAX_PDF_SIZE = 20 * 1024 * 1024 // 20MB
const ALLOWED_MIME = 'application/pdf'

/** Değerlemeye ait belge listesi (versiyonlar) */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const valuation = await prisma.propertyValuation.findUnique({
      where: { id },
      select: { id: true },
    })
    if (!valuation) return NextResponse.json({ error: 'Değerleme bulunamadı' }, { status: 404 })

    const docs = await prisma.propertyValuationDocument.findMany({
      where: { valuationId: id },
      orderBy: { versionNumber: 'desc' },
    })
    return NextResponse.json(docs)
  } catch (error) {
    console.error('Valuation documents list error:', error)
    return NextResponse.json({ error: 'Belgeler alınamadı' }, { status: 500 })
  }
}

/** PDF yükle (yeni veya yeni versiyon) */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const valuation = await prisma.propertyValuation.findUnique({
      where: { id },
      include: { property: { select: { id: true, title: true } } },
    })
    if (!valuation) return NextResponse.json({ error: 'Değerleme bulunamadı' }, { status: 404 })

    const formData = await req.formData()
    const file = formData.get('file') ?? formData.get('pdf')
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'PDF dosyası yükleyin' }, { status: 400 })
    }
    if (file.type !== ALLOWED_MIME) {
      return NextResponse.json({ error: 'Sadece PDF kabul edilir' }, { status: 400 })
    }
    if (file.size > MAX_PDF_SIZE) {
      return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })
    }

    await mkdir(VALUATION_UPLOAD_DIR, { recursive: true })

    const ext = path.extname(file.name) || '.pdf'
    const storedName = `${valuation.propertyId}_${(valuation.bankName || 'banka').replace(/[^a-z0-9]/gi, '_')}_${valuation.reportNo || 'RAPOR'}_${new Date(valuation.reportDate).toISOString().slice(0, 10)}_${randomUUID().slice(0, 8)}${ext}`
    const filePath = path.join(VALUATION_UPLOAD_DIR, storedName)
    const bytes = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(bytes))

    const lastDoc = await prisma.propertyValuationDocument.findFirst({
      where: { valuationId: id },
      orderBy: { versionNumber: 'desc' },
    })
    const versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1

    await prisma.propertyValuationDocument.updateMany({
      where: { valuationId: id },
      data: { isActiveVersion: false },
    })

    const relativePath = path.relative(process.cwd(), filePath)
    const doc = await prisma.propertyValuationDocument.create({
      data: {
        valuationId: id,
        fileName: storedName,
        originalFileName: file.name,
        filePath: relativePath,
        fileSize: file.size,
        mimeType: file.type,
        versionNumber,
        isActiveVersion: true,
      },
    })

    return NextResponse.json({
      id: doc.id,
      fileName: doc.fileName,
      originalFileName: doc.originalFileName,
      fileSize: doc.fileSize,
      versionNumber: doc.versionNumber,
      isActiveVersion: doc.isActiveVersion,
    })
  } catch (error) {
    console.error('Valuation document upload error:', error)
    return NextResponse.json({ error: 'PDF yüklenemedi' }, { status: 500 })
  }
}
