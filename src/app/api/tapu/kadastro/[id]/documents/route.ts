import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { writeFile, mkdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'kadastro-documents')
const MAX_PDF_SIZE = 20 * 1024 * 1024
const ALLOWED_MIME = 'application/pdf'
const DOC_TYPES = ['KADASTRO_TESPIT', 'OLCUM_KROKISI', 'IMAR_DURUM', 'HARITA_PROJESI', 'YOLA_TERK_PLANI', 'RESMI_YAZISMA', 'BELEDIYE_YAZISI', 'DIGER'] as const

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const rec = await prisma.cadastreProcess.findUnique({ where: { id }, select: { id: true } })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    const docs = await prisma.cadastreDocument.findMany({
      where: { cadastreId: id },
      orderBy: [{ docType: 'asc' }, { versionNumber: 'desc' }],
    })
    return NextResponse.json(docs)
  } catch (error) {
    console.error('Kadastro documents list error:', error)
    return NextResponse.json({ error: 'Belgeler alınamadı' }, { status: 500 })
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const uploadedById = (token?.id ?? token?.sub) as string | null ?? null

    const { id } = await params
    const rec = await prisma.cadastreProcess.findUnique({ where: { id } })
    if (!rec) return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })

    const formData = await req.formData()
    const file = formData.get('file') ?? formData.get('pdf')
    const docType = formData.get('docType') as string | null
    if (!(file instanceof File)) return NextResponse.json({ error: 'PDF dosyası yükleyin' }, { status: 400 })
    if (file.type !== ALLOWED_MIME) return NextResponse.json({ error: 'Sadece PDF kabul edilir' }, { status: 400 })
    if (file.size > MAX_PDF_SIZE) return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })
    const dt = docType && DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number]) ? docType : 'DIGER'

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || '.pdf'
    const storedName = `Kadastro_${id.slice(-8)}_${dt}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const filePath = path.join(UPLOAD_DIR, storedName)
    const bytes = await file.arrayBuffer()
    await writeFile(filePath, Buffer.from(bytes))

    const lastDoc = await prisma.cadastreDocument.findFirst({
      where: { cadastreId: id, docType: dt },
      orderBy: { versionNumber: 'desc' },
    })
    const versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1
    await prisma.cadastreDocument.updateMany({ where: { cadastreId: id, docType: dt }, data: { isActiveVersion: false } })

    const relativePath = path.relative(process.cwd(), filePath)
    const doc = await prisma.cadastreDocument.create({
      data: {
        cadastreId: id,
        docType: dt,
        fileName: storedName,
        originalFileName: file.name,
        filePath: relativePath,
        fileSize: file.size,
        mimeType: file.type,
        versionNumber,
        isActiveVersion: true,
        uploadedById,
      },
    })
    return NextResponse.json(doc)
  } catch (error) {
    console.error('Kadastro document upload error:', error)
    return NextResponse.json({ error: 'PDF yüklenemedi' }, { status: 500 })
  }
}
