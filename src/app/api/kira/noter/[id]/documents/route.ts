import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'notary-documents')
const MAX_PDF_SIZE = 20 * 1024 * 1024
const DOC_TYPES = ['IHTAR_METNI', 'NOTER_ONAYLI', 'TEBLIGAT_BELGESI', 'TESLIM_TUTANAGI', 'IADE_BELGESI', 'ODEME_DEKONTU', 'DIGER'] as const

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const uploadedById = (token?.id ?? token?.sub) as string | null ?? null
    const { id } = await params
    const notaryProcess = await prisma.notaryProcess.findUnique({ where: { id } })
    if (!notaryProcess) return NextResponse.json({ error: 'Noter kaydı bulunamadı' }, { status: 404 })

    const formData = await req.formData()
    const file = formData.get('file')
    const docType = String(formData.get('docType') || 'DIGER')
    if (!(file instanceof File)) return NextResponse.json({ error: 'PDF dosyası yükleyin' }, { status: 400 })
    if (file.type !== 'application/pdf') return NextResponse.json({ error: 'Sadece PDF kabul edilir' }, { status: 400 })
    if (file.size > MAX_PDF_SIZE) return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })
    const dt = DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number]) ? docType : 'DIGER'

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || '.pdf'
    const storedName = `Notary_${id.slice(-8)}_${dt}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const abs = path.join(UPLOAD_DIR, storedName)
    await writeFile(abs, Buffer.from(await file.arrayBuffer()))

    const last = await prisma.notaryDocument.findFirst({ where: { notaryProcessId: id, docType: dt }, orderBy: { versionNumber: 'desc' } })
    const versionNumber = last ? last.versionNumber + 1 : 1
    await prisma.notaryDocument.updateMany({ where: { notaryProcessId: id, docType: dt }, data: { isActiveVersion: false } })
    const doc = await prisma.notaryDocument.create({
      data: {
        notaryProcessId: id,
        docType: dt,
        fileName: storedName,
        originalFileName: file.name,
        filePath: path.relative(process.cwd(), abs),
        fileSize: file.size,
        mimeType: file.type,
        versionNumber,
        isActiveVersion: true,
        uploadedById,
      },
    })
    return NextResponse.json(doc)
  } catch (error) {
    console.error('Notary document upload error:', error)
    return NextResponse.json({ error: 'Belge yüklenemedi' }, { status: 500 })
  }
}
