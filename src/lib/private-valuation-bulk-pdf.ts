import { readFile } from 'fs/promises'
import { PDFDocument } from 'pdf-lib'
import JSZip from 'jszip'
import { resolvePrivateValuationFilePath } from '@/lib/private-valuation-uploads'

export type BulkPdfEntry = {
  requestId: string
  fileName: string
  buffer: Buffer
}

function sanitizeFileName(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim() || 'rapor'
}

export function uniqueBulkFileName(base: string, usedNames: Map<string, number>): string {
  let fileName = sanitizeFileName(base.endsWith('.pdf') ? base : `${base}.pdf`)
  const count = usedNames.get(fileName) ?? 0
  usedNames.set(fileName, count + 1)
  if (count > 0) {
    const ext = fileName.toLowerCase().endsWith('.pdf') ? '.pdf' : ''
    const stem = ext ? fileName.slice(0, -4) : fileName
    fileName = `${stem} (${count + 1})${ext || '.pdf'}`
  }
  return fileName
}

export async function loadBulkPdfEntries(
  docs: {
    requestId: string
    originalFileName: string | null
    fileName: string
    filePath: string
    propertyLabel: string | null
    reportNo: string | null
    unitLabel: string | null
  }[]
): Promise<{ entries: BulkPdfEntry[]; missing: string[] }> {
  const entries: BulkPdfEntry[] = []
  const missing: string[] = []
  const usedNames = new Map<string, number>()

  for (const doc of docs) {
    const absolutePath = resolvePrivateValuationFilePath(doc.filePath)
    if (!absolutePath) {
      missing.push(doc.requestId)
      continue
    }
    let buffer: Buffer
    try {
      buffer = await readFile(absolutePath)
    } catch {
      missing.push(doc.requestId)
      continue
    }

    const base =
      doc.originalFileName?.trim() ||
      `${doc.propertyLabel || 'Rapor'}${doc.unitLabel ? ` - ${doc.unitLabel}` : ''}${doc.reportNo ? ` (${doc.reportNo})` : ''}.pdf`
    const fileName = uniqueBulkFileName(base, usedNames)

    entries.push({ requestId: doc.requestId, fileName, buffer })
  }

  return { entries, missing }
}

export async function mergePdfBuffers(buffers: Buffer[]): Promise<Buffer> {
  const merged = await PDFDocument.create()
  for (const buf of buffers) {
    const src = await PDFDocument.load(buf, { ignoreEncryption: true })
    const copied = await merged.copyPages(src, src.getPageIndices())
    for (const page of copied) merged.addPage(page)
  }
  return Buffer.from(await merged.save())
}

export async function zipPdfEntries(entries: BulkPdfEntry[]): Promise<Buffer> {
  const zip = new JSZip()
  for (const e of entries) zip.file(e.fileName, e.buffer)
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } }))
}

export function bulkDownloadFilename(opts: {
  mode: 'merged' | 'zip'
  customerLabel?: string | null
  count: number
}): string {
  const stamp = new Date().toISOString().slice(0, 10)
  const customer = opts.customerLabel ? sanitizeFileName(opts.customerLabel).slice(0, 40) : 'filtre'
  const ext = opts.mode === 'merged' ? 'pdf' : 'zip'
  return `Ekspertiz-${customer}-${opts.count}-rapor-${stamp}.${ext}`
}
