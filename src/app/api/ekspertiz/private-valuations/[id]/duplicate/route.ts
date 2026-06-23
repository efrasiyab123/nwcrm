import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { copyFile, mkdir } from 'fs/promises'
import path from 'path'
import { randomUUID } from 'crypto'
import {
  PRIVATE_VALUATION_UPLOAD_DIR,
  resolvePrivateValuationFilePath,
  toStoredRelativePath,
} from '@/lib/private-valuation-uploads'

function cloneReportData(raw: unknown): unknown {
  if (raw == null) return undefined
  return JSON.parse(JSON.stringify(raw))
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const source = await prisma.privateValuationRequest.findUnique({
      where: { id },
      include: {
        documents: {
          where: { documentType: { not: 'PDF_REPORT' } },
          orderBy: [{ sortOrder: 'asc' }, { uploadedAt: 'asc' }],
        },
      },
    })
    if (!source) return NextResponse.json({ error: 'Kaynak rapor bulunamadı' }, { status: 404 })

    const body = (await req.json().catch(() => ({}))) as {
      unitLabel?: string
      copyDocuments?: boolean
    }
    const copyDocuments = body.copyDocuments !== false
    const unitLabel =
      body.unitLabel !== undefined ? String(body.unitLabel).trim() || null : source.unitLabel

    const clone = await prisma.privateValuationRequest.create({
      data: {
        propertyId: source.propertyId,
        propertyLabel: source.propertyLabel,
        parentRequestId: id,
        requestedByType: source.requestedByType,
        cashCariId: source.cashCariId,
        customerId: source.customerId,
        malikAdi: source.malikAdi,
        requestDate: new Date(),
        channel: source.channel,
        purpose: source.purpose,
        priority: source.priority,
        notes: source.notes,
        assignedUserId: source.assignedUserId,
        status: 'DRAFT',
        paymentStatus: source.paymentStatus,
        checklistTapu: source.checklistTapu,
        checklistFotograf: source.checklistFotograf,
        checklistKonum: source.checklistKonum,
        checklistEmsal: source.checklistEmsal,
        region: source.region,
        emsalList: source.emsalList ?? undefined,
        avgUnitPrice: source.avgUnitPrice,
        locationScore: source.locationScore,
        buildingAgeScore: source.buildingAgeScore,
        transportScore: source.transportScore,
        riskScore: source.riskScore,
        totalScore: source.totalScore,
        suggestedSaleMin: source.suggestedSaleMin,
        suggestedSaleMax: source.suggestedSaleMax,
        valuationAmount: source.valuationAmount,
        valuationCurrency: source.valuationCurrency,
        valuationReason: source.valuationReason,
        preparedBy: source.preparedBy,
        approvedBy: null,
        serviceFee: source.serviceFee,
        vatRate: source.vatRate,
        vatIncluded: source.vatIncluded,
        totalFee: source.totalFee,
        invoiceRequired: source.invoiceRequired,
        paymentMethod: source.paymentMethod,
        reportNo: null,
        reportDate: source.reportDate,
        propertyNature: source.propertyNature,
        unitLabel,
        scheduledDate: source.scheduledDate,
        inspectionDate: source.inspectionDate,
        reportData: cloneReportData(source.reportData) ?? undefined,
      },
    })

    let documentsCopied = 0
    if (copyDocuments && source.documents.length) {
      await mkdir(PRIVATE_VALUATION_UPLOAD_DIR, { recursive: true })
      for (const doc of source.documents) {
        const srcPath = resolvePrivateValuationFilePath(doc.filePath)
        if (!srcPath) {
          console.warn('Belge kaynağı bulunamadı:', doc.id, doc.filePath)
          continue
        }
        const ext = path.extname(doc.fileName) || path.extname(doc.originalFileName) || ''
        const storedName = `PV_${clone.id.slice(-8)}_${doc.documentType}_${Date.now()}_${randomUUID().slice(0, 6)}${ext}`
        const destPath = path.join(PRIVATE_VALUATION_UPLOAD_DIR, storedName)
        try {
          await copyFile(srcPath, destPath)
        } catch (err) {
          console.warn('Belge kopyalanamadı:', doc.id, err)
          continue
        }
        await prisma.privateValuationDocument.create({
          data: {
            requestId: clone.id,
            fileName: storedName,
            originalFileName: doc.originalFileName,
            filePath: toStoredRelativePath(destPath),
            fileSize: doc.fileSize,
            mimeType: doc.mimeType,
            documentType: doc.documentType,
            caption: doc.caption,
            sortOrder: doc.sortOrder,
            versionNumber: 1,
            isActiveVersion: true,
          },
        })
        documentsCopied += 1
      }
    }

    return NextResponse.json({
      id: clone.id,
      parentRequestId: id,
      documentsCopied,
    })
  } catch (error) {
    console.error('Private valuation duplicate error:', error)
    return NextResponse.json({ error: 'Rapor kopyalanamadı' }, { status: 500 })
  }
}
