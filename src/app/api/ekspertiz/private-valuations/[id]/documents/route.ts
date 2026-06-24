import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import { DOCUMENT_TYPES, type DocumentType } from '@/lib/spk-valuation-report'
import { buildEmsalPhotoCaption } from '@/lib/emsal-document'
import {
  PRIVATE_VALUATION_UPLOAD_DIR,
  resolvePrivateValuationFilePath,
  toStoredRelativePath,
} from '@/lib/private-valuation-uploads'

const MAX_FILE_SIZE = 20 * 1024 * 1024

const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
])

function isValidDocType(v: string): v is DocumentType {
  return DOCUMENT_TYPES.some((d) => d.value === v)
}

/** Belge listesi */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const docType = req.nextUrl.searchParams.get('documentType')
    const req_ = await prisma.privateValuationRequest.findUnique({ where: { id }, select: { id: true } })
    if (!req_) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 })
    const docs = await prisma.privateValuationDocument.findMany({
      where: { requestId: id, ...(docType ? { documentType: docType } : {}) },
      orderBy: [{ documentType: 'asc' }, { sortOrder: 'asc' }, { versionNumber: 'desc' }],
    })
    return NextResponse.json(docs)
  } catch (error) {
    console.error('Private valuation documents list error:', error)
    return NextResponse.json({ error: 'Belgeler alınamadı' }, { status: 500 })
  }
}

/** PDF / fotoğraf / belge yükle */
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
    const docTypeRaw = (formData.get('documentType') as string) || 'PDF_REPORT'
    const documentType = isValidDocType(docTypeRaw) ? docTypeRaw : 'OTHER'
    const captionRaw = (formData.get('caption') as string) || null
    const emsalIndexRaw = formData.get('emsalIndex')
    const sortOrderInput = Number(formData.get('sortOrder') || 0)

    let caption = captionRaw?.trim() || null
    if (documentType === 'EMSAL_PHOTO' && emsalIndexRaw != null && String(emsalIndexRaw) !== '') {
      caption = buildEmsalPhotoCaption(Number(emsalIndexRaw), captionRaw)
    }

    if (!(file instanceof File)) return NextResponse.json({ error: 'Dosya yükleyin' }, { status: 400 })
    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json({ error: 'PDF veya görsel (JPG/PNG/WebP) yükleyin' }, { status: 400 })
    }
    if (file.size > MAX_FILE_SIZE) return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })

    await mkdir(PRIVATE_VALUATION_UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || (file.type === 'application/pdf' ? '.pdf' : '.jpg')
    const storedName = `PV_${id.slice(-8)}_${documentType}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const filePath = path.join(PRIVATE_VALUATION_UPLOAD_DIR, storedName)
    const bytes = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(bytes))

    const versioned = documentType === 'PDF_REPORT'
    let versionNumber = 1
    if (versioned) {
      const lastDoc = await prisma.privateValuationDocument.findFirst({
        where: { requestId: id, documentType: 'PDF_REPORT' },
        orderBy: { versionNumber: 'desc' },
      })
      versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1
      await prisma.privateValuationDocument.updateMany({
        where: { requestId: id, documentType: 'PDF_REPORT' },
        data: { isActiveVersion: false },
      })
    }

    let sortOrder = sortOrderInput
    if (!sortOrder) {
      const last = await prisma.privateValuationDocument.findFirst({
        where: { requestId: id, documentType },
        orderBy: { sortOrder: 'desc' },
        select: { sortOrder: true },
      })
      sortOrder = (last?.sortOrder ?? 0) + 1
    }

    const relativePath = toStoredRelativePath(filePath)
    const doc = await prisma.privateValuationDocument.create({
      data: {
        requestId: id,
        fileName: storedName,
        originalFileName: file.name,
        filePath: relativePath,
        fileSize: file.size,
        mimeType: file.type,
        documentType,
        caption,
        sortOrder,
        versionNumber,
        isActiveVersion: true,
      },
    })
    return NextResponse.json({
      id: doc.id,
      fileName: doc.fileName,
      originalFileName: doc.originalFileName,
      fileSize: doc.fileSize,
      documentType: doc.documentType,
      versionNumber: doc.versionNumber,
      isActiveVersion: doc.isActiveVersion,
    })
  } catch (error) {
    console.error('Private valuation document upload error:', error)
    return NextResponse.json({ error: 'Dosya yüklenemedi' }, { status: 500 })
  }
}
