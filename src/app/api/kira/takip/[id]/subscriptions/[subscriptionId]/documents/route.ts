import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { mkdir, writeFile } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'lease-subscription-documents')
const DOC_TYPES = ['TRANSFER_FORM', 'LAST_INVOICE', 'DEPOSIT_RECEIPT', 'OPEN_CLOSE_DOC', 'OTHER'] as const
const MAX_SIZE = 20 * 1024 * 1024

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; subscriptionId: string }> }
) {
  try {
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
    const uploadedById = (token?.id ?? token?.sub) as string | null ?? null
    const { id, subscriptionId } = await params
    const sub = await prisma.leaseSubscription.findFirst({ where: { id: subscriptionId, leaseTrackingId: id } })
    if (!sub) return NextResponse.json({ error: 'Abonelik bulunamadı' }, { status: 404 })
    const formData = await req.formData()
    const file = formData.get('file')
    const docType = String(formData.get('docType') || 'OTHER')
    if (!(file instanceof File)) return NextResponse.json({ error: 'PDF yükleyin' }, { status: 400 })
    if (file.type !== 'application/pdf') return NextResponse.json({ error: 'Sadece PDF' }, { status: 400 })
    if (file.size > MAX_SIZE) return NextResponse.json({ error: 'Max 20MB' }, { status: 400 })
    const dt = DOC_TYPES.includes(docType as (typeof DOC_TYPES)[number]) ? docType : 'OTHER'

    await mkdir(UPLOAD_DIR, { recursive: true })
    const ext = path.extname(file.name) || '.pdf'
    const stored = `LeaseSub_${subscriptionId.slice(-8)}_${dt}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
    const abs = path.join(UPLOAD_DIR, stored)
    await writeFile(abs, Buffer.from(await file.arrayBuffer()))

    const last = await prisma.leaseSubscriptionDocument.findFirst({ where: { subscriptionId, docType: dt }, orderBy: { versionNumber: 'desc' } })
    const version = last ? last.versionNumber + 1 : 1
    await prisma.leaseSubscriptionDocument.updateMany({ where: { subscriptionId, docType: dt }, data: { isActiveVersion: false } })
    const doc = await prisma.leaseSubscriptionDocument.create({
      data: {
        subscriptionId,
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
    console.error('Lease subscription document upload error:', error)
    return NextResponse.json({ error: 'Belge yüklenemedi' }, { status: 500 })
  }
}
