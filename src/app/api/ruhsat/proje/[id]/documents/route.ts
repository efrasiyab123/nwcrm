import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'ruhsat-proje-documents')
const MAX_FILE = 20 * 1024 * 1024
const CATS = ['CONTRACT_DRAFT', 'CONTRACT_SIGNED', 'POWER_OF_ATTORNEY', 'EXPENSE_VOUCHER', 'LAND_INVOICE', 'OTHER'] as const

function inferEvent(category: string) {
  if (category === 'CONTRACT_DRAFT') return 'CONTRACT_DRAFT_UPLOADED'
  if (category === 'CONTRACT_SIGNED') return 'SIGNED'
  if (category === 'POWER_OF_ATTORNEY') return 'POWER_OF_ATTORNEY_ADDED'
  if (category === 'EXPENSE_VOUCHER') return 'EXPENSE_VOUCHER_ADDED'
  if (category === 'LAND_INVOICE') return 'LAND_INVOICE_ISSUED'
  return 'DOCUMENT_ADDED'
}

function calcMissingDocCount(contractType: string, powerStatus: string, categories: string[]) {
  const set = new Set(categories)
  let missing = 0
  if (!set.has('CONTRACT_SIGNED')) missing += 1
  if (!['HAS', 'NONE', 'EXPIRED'].includes(powerStatus)) missing += 1
  if (contractType === 'KAT_KARSILIGI') {
    if (!set.has('LAND_INVOICE') && !set.has('EXPENSE_VOUCHER')) missing += 1
  }
  return missing
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const project = await prisma.contractorProject.findUnique({ where: { id }, include: { documents: { select: { category: true } } } })
    if (!project) return NextResponse.json({ error: 'Proje bulunamadı' }, { status: 404 })

    const fd = await req.formData()
    const file = fd.get('file')
    const categoryRaw = String(fd.get('category') || 'OTHER')
    const note = fd.get('note') ? String(fd.get('note')) : null
    const actor = fd.get('actor') ? String(fd.get('actor')) : null
    if (!(file instanceof File)) return NextResponse.json({ error: 'Dosya gerekli' }, { status: 400 })
    if (file.size > MAX_FILE) return NextResponse.json({ error: 'Dosya en fazla 20MB olabilir' }, { status: 400 })
    const mime = file.type || 'application/octet-stream'
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(mime)) return NextResponse.json({ error: 'Sadece PDF/JPG/PNG yüklenebilir' }, { status: 400 })
    const category = CATS.includes(categoryRaw as (typeof CATS)[number]) ? categoryRaw : 'OTHER'

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || (mime === 'application/pdf' ? '.pdf' : '.jpg')
    const stored = `RuhsatProje_${id.slice(-8)}_${category}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const abs = path.join(UPLOAD_DIR, stored)
    await writeFile(abs, Buffer.from(await file.arrayBuffer()))

    const doc = await prisma.contractorProjectDocument.create({
      data: {
        projectId: id,
        category,
        subType: fd.get('subType') ? String(fd.get('subType')) : null,
        fileName: stored,
        originalFileName: file.name,
        filePath: path.relative(process.cwd(), abs),
        fileSize: file.size,
        mimeType: mime,
        note,
        uploadedBy: actor,
      },
    })

    await prisma.contractorProjectEvent.create({
      data: {
        projectId: id,
        eventType: inferEvent(category),
        eventDate: new Date(),
        actorName: actor,
        note: note || `${category} eklendi`,
        documentId: doc.id,
      },
    })

    const categories = [...project.documents.map((x) => x.category), category]
    const missing = calcMissingDocCount(project.contractType, project.powerOfAttorneyStatus, categories)
    await prisma.contractorProject.update({
      where: { id },
      data: {
        missingDocCount: missing,
        status: category === 'CONTRACT_SIGNED' && ['DRAFT', 'COLLECTING'].includes(project.status) ? 'SIGNED' : project.status,
      },
    })

    return NextResponse.json(doc, { status: 201 })
  } catch (error) {
    console.error('Ruhsat proje doc upload error:', error)
    return NextResponse.json({ error: 'Belge yüklenemedi' }, { status: 500 })
  }
}
