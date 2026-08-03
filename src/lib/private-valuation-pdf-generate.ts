import { randomUUID } from 'crypto'
import { prisma } from '@/lib/db'
import { ensurePdfkitAfmAssets } from '@/lib/pdfkit-afm'
import { toDbStoredPath } from '@/lib/private-valuation-uploads'
import { mergeReportData } from '@/lib/spk-valuation-report'
import { generateSpkValuationPdf } from '@/lib/spk-valuation-pdf'

export type GeneratedPrivateValuationPdf = {
  requestId: string
  buffer: Buffer
  originalFileName: string
  documentId: string
  versionNumber: number
}

/** Form verilerinden SPK rapor PDF üret, DB'ye kaydet ve buffer döndür */
export async function generateAndStorePrivateValuationPdf(requestId: string): Promise<GeneratedPrivateValuationPdf> {
  await ensurePdfkitAfmAssets()

  // Metadata ayrı; BYTEA'lar tek sorguda toplanırsa query_timeout'a takılır
  const req_ = await prisma.privateValuationRequest.findUnique({
    where: { id: requestId },
    include: {
      property: { select: { title: true } },
      documents: {
        where: { documentType: { not: 'PDF_REPORT' } },
        select: {
          id: true,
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
  if (!req_) throw new Error('Rapor bulunamadı')

  const attachments = []
  for (const meta of req_.documents) {
    const blob = await prisma.privateValuationDocument.findUnique({
      where: { id: meta.id },
      select: { fileData: true },
    })
    attachments.push({
      documentType: meta.documentType,
      originalFileName: meta.originalFileName,
      caption: meta.caption,
      filePath: meta.filePath,
      mimeType: meta.mimeType,
      sortOrder: meta.sortOrder,
      fileData: blob?.fileData ?? null,
    })
  }

  const reportData = mergeReportData(req_.reportData)
  const reportDate =
    req_.reportDate != null
      ? new Date(req_.reportDate).toLocaleDateString('tr-TR')
      : reportData.summary.reportDate || undefined

  const propertyTitle = req_.propertyLabel || reportData.property.title || req_.property?.title || 'Taşınmaz'
  const buffer = await generateSpkValuationPdf(reportData, {
    propertyTitle,
    reportNo: req_.reportNo,
    reportDate,
    attachments,
  })

  const storedName = `PV_${requestId.slice(-8)}_GEN_${Date.now()}_${randomUUID().slice(0, 6)}.pdf`

  const lastDoc = await prisma.privateValuationDocument.findFirst({
    where: { requestId, documentType: 'PDF_REPORT' },
    orderBy: { versionNumber: 'desc' },
  })
  const versionNumber = lastDoc ? lastDoc.versionNumber + 1 : 1

  await prisma.privateValuationDocument.updateMany({
    where: { requestId, documentType: 'PDF_REPORT' },
    data: { isActiveVersion: false },
  })

  const title = propertyTitle.replace(/[^a-z0-9ğüşıöçĞÜŞİÖÇ ]/gi, '').trim()
  const originalFileName = `${title || 'Rapor'} Değerleme Raporu.pdf`

  const doc = await prisma.privateValuationDocument.create({
    data: {
      requestId,
      fileName: storedName,
      originalFileName,
      filePath: toDbStoredPath(storedName),
      fileData: buffer,
      fileSize: buffer.length,
      mimeType: 'application/pdf',
      documentType: 'PDF_REPORT',
      versionNumber,
      isActiveVersion: true,
    },
  })

  return {
    requestId,
    buffer,
    originalFileName,
    documentId: doc.id,
    versionNumber: doc.versionNumber,
  }
}
