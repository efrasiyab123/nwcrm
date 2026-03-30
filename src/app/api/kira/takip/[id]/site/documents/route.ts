import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'lease-site-documents')
const DOC_TYPES = ['MANAGEMENT_DECISION', 'DUE_NOTICE', 'PAYMENT_RECEIPT', 'WARNING_LETTER', 'OTHER'] as const

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const uploadedById = (token?.id ?? token?.sub) as string | null ?? null
    const { id } = await params
    const site = await prisma.leaseSiteTracking.findUnique({ where: { leaseTrackingId: id } })
    if (!site) return NextResponse.json({ error: 'Site kaydı bulunamadı' }, { status: 404 })
    const formData = await req.formData()
    const file = formData.get('file')
    const docType = String(formData.get('docType') || 'OTHER')
    if (!(file instanceof File)) return NextResponse.json({ error: 'PDF yükleyin' }, { status: 400 })
    if (file.type !== 'application/pdf') return NextResponse.json({ error: 'Sadece PDF' }, { status: 400 })

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || '.pdf'
    const stored = `LeaseSite_${site.id.slice(-8)}_${docType}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const abs = path.join(UPLOAD_DIR, stored)
    await writeFile(abs, Buffer.from(await file.arrayBuffer()))

    const dt = DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number]) ? docType : 'OTHER'
    const last = await prisma.leaseSiteDocument.findFirst({ where: { siteTrackingId: site.id, docType: dt }, orderBy: { versionNumber: 'desc' } })
    const version = last ? last.versionNumber + 1 : 1
    await prisma.leaseSiteDocument.updateMany({ where: { siteTrackingId: site.id, docType: dt }, data: { isActiveVersion: false } })
    const doc = await prisma.leaseSiteDocument.create({
      data: {
        siteTrackingId: site.id,
        docType: dt,
        fileName: stored,
        originalFileName: file.name,
        filePath: path.relative(process.cwd(), abs),
        fileSize: file.size,
        mimeType: file.type,
        versionNumber: version,
        isActiveVersion: true,
        uploadedById,
      },
    })
    return NextResponse.json(doc)
  } catch (error) {
    console.error('Lease site document upload error:', error)
    return NextResponse.json({ error: 'Belge yüklenemedi' }, { status: 500 })
  }
}
