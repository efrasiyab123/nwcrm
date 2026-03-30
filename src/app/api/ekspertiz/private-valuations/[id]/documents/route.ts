import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'private-valuations')
const MAX_PDF_SIZE = 20 * 1024 * 1024
const ALLOWED_MIME = 'application/pdf'

/** Belge listesi */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const req_ = await prisma.privateValuationRequest.findUnique({ where: { id }, select: { id: true } })
    if (!req_) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })
    const docs = await prisma.privateValuationDocument.findMany({
      where: { requestId: id },
      orderBy: { versionNumber: 'desc' },
    })
    return NextResponse.json(docs)
  } catch (error) {
    console.error('Private valuation documents list error:', error)
    return NextResponse.json({ error: 'Belgeler alınamadı' }, { status: 500 })
  }
}

/** PDF yükle */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const req_ = await prisma.privateValuationRequest.findUnique({ where: { id } })
    if (!req_) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })

    const formData = await req.formData()
    const file = formData.get('file') ?? formData.get('pdf')
    if (!(file instanceof File)) return NextResponse.json({ error: 'PDF dosyası yükleyin' }, { status: 400 })
    if (file.type !== ALLOWED_MIME) return NextResponse.json({ error: 'Sadece PDF kabul edilir' }, { status: 400 })
    if (file.size > MAX_PDF_SIZE) return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || '.pdf'
    const storedName = `PV_${id.slice(-8)}_v${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const filePath = path.join(UPLOAD_DIR, storedName)
    const bytes = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(bytes))

    const lastDoc = await prisma.privateValuationDocument.findFirst({
      where: { requestId: id },
      orderBy: { versionNumber: 'desc' },
    })
    const versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1

    await prisma.privateValuationDocument.updateMany({
      where: { requestId: id },
      data: { isActiveVersion: false },
    })

    const relativePath = path.relative(process.cwd(), filePath)
    const doc = await prisma.privateValuationDocument.create({
      data: {
        requestId: id,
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
    console.error('Private valuation document upload error:', error)
    return NextResponse.json({ error: 'PDF yüklenemedi' }, { status: 500 })
  }
}
