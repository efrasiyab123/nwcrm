import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { mergeReportData } from '@/lib/spk-valuation-report'
import { generateSpkValuationPdf } from '@/lib/spk-valuation-pdf'
import { writeFile, mkdir, copyFile, access, readdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'private-valuations')

export const maxDuration = 120
export const dynamic = 'force-dynamic'

let afmAssetsReady: Promise<void> | null = null

async function ensurePdfkitAfmAssets() {
  if (afmAssetsReady) return afmAssetsReady
  afmAssetsReady = (async () => {
    const srcDir = path.join(process.cwd(), 'node_modules', 'pdfkit', 'js', 'data')
    const destDirs = [
      path.join(process.cwd(), '.next', 'dev', 'server', 'vendor-chunks', 'data'),
      path.join(process.cwd(), '.next', 'server', 'vendor-chunks', 'data'),
      path.join(process.cwd(), '.cache', 'pdfkit-data'),
    ]
    for (const destDir of destDirs) {
      const probe = path.join(destDir, 'Helvetica.afm')
      try {
        await access(probe)
        return
      } catch {
        await mkdir(destDir, { recursive: true })
        const files = await readdir(srcDir)
        await Promise.all(
          files
            .filter((f) => f.endsWith('.afm') || f.endsWith('.icc'))
            .map((f) => copyFile(path.join(srcDir, f), path.join(destDir, f)))
        )
        try {
          await access(probe)
          return
        } catch {
          /* try next dest */
        }
      }
    }
  })()
  return afmAssetsReady
}

/** Form verilerinden SPK rapor PDF üret ve kaydet */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensurePdfkitAfmAssets()
    const { id } = await params
    const req_ = await prisma.privateValuationRequest.findUnique({
      where: { id },
      include: {
        property: { select: { title: true } },
        documents: {
          where: { documentType: { not: 'PDF_REPORT' } },
          select: {
            documentType: true,
            originalFileName: true,
            caption: true,
            filePath: true,
            mimeType: true,
            sortOrder: true,
          },
          orderBy: [{ sortOrder: 'asc' }, { uploadedAt: 'asc' }],
        },
      },
    })
    if (!req_) return NextResponse.json({ error: 'Rapor bulunamadı' }, { status: 404 })

    const reportData = mergeReportData(req_.reportData)
    const reportDate =
      req_.reportDate != null
        ? new Date(req_.reportDate).toLocaleDateString('tr-TR')
        : reportData.summary.reportDate || undefined
    const buffer = await generateSpkValuationPdf(reportData, {
      propertyTitle: req_.propertyLabel || reportData.property.title || req_.property?.title || 'Taşınmaz',
      reportNo: req_.reportNo,
      reportDate,
      attachments: req_.documents,
    })

    await mkdir(UPLOAD_DIR, { recursive: true })
    const storedName = `PV_${id.slice(-8)}_GEN_${Date.now()}_${randomUUID().slice(0, 6)}.pdf`
    const filePath = path.join(UPLOAD_DIR, storedName)
    await writeFile(filePath, buffer)

    const lastDoc = await prisma.privateValuationDocument.findFirst({
      where: { requestId: id, documentType: 'PDF_REPORT' },
      orderBy: { versionNumber: 'desc' },
    })
    const versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1

    await prisma.privateValuationDocument.updateMany({
      where: { requestId: id, documentType: 'PDF_REPORT' },
      data: { isActiveVersion: false },
    })

    const relativePath = path.relative(process.cwd(), filePath)
    const title = (req_.propertyLabel || reportData.property.title || req_.property?.title || 'Rapor').replace(/[^a-z0-9ğüşıöçĞÜŞİÖÇ ]/gi, '').trim()
    const doc = await prisma.privateValuationDocument.create({
      data: {
        requestId: id,
        fileName: storedName,
        originalFileName: `${title} Değerleme Raporu.pdf`,
        filePath: relativePath,
        fileSize: buffer.length,
        mimeType: 'application/pdf',
        documentType: 'PDF_REPORT',
        versionNumber,
        isActiveVersion: true,
      },
    })

    if (req_.status === 'DRAFT' || req_.status === 'IN_PROGRESS') {
      await prisma.privateValuationRequest.update({
        where: { id },
        data: { status: 'REPORT_READY' },
      })
    }

    return NextResponse.json({
      id: doc.id,
      versionNumber: doc.versionNumber,
      downloadUrl: `/api/ekspertiz/private-valuations/documents/${doc.id}/download`,
    })
  } catch (error) {
    console.error('Private valuation PDF generate error:', error)
    return NextResponse.json(
      { error: `PDF oluşturulamadı: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}` },
      { status: 500 }
    )
  }
}
