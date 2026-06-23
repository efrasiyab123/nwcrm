import { accessSync } from 'fs'
import path from 'path'
import type PDFKit from 'pdfkit'

export const FONT_REGULAR = 'SpkRegular'
export const FONT_BOLD = 'SpkBold'

function firstExisting(...paths: string[]): string | null {
  for (const p of paths) {
    try {
      accessSync(p)
      return p
    } catch {
      /* try next */
    }
  }
  return null
}

let cachedFontPaths: { regular: string; bold: string } | null = null

export function resolveFontPaths(): { regular: string; bold: string } {
  if (cachedFontPaths) return cachedFontPaths
  const cwd = process.cwd()
  const regular = firstExisting(
    path.join(cwd, 'public', 'fonts', 'Arial.ttf'),
    path.join(cwd, 'node_modules', 'dejavu-fonts-ttf', 'ttf', 'DejaVuSans.ttf'),
    'C:\\Windows\\Fonts\\arial.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
  )
  const bold = firstExisting(
    path.join(cwd, 'public', 'fonts', 'Arial-Bold.ttf'),
    path.join(cwd, 'node_modules', 'dejavu-fonts-ttf', 'ttf', 'DejaVuSans-Bold.ttf'),
    'C:\\Windows\\Fonts\\arialbd.ttf',
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
  )
  if (!regular || !bold) {
    throw new Error('Türkçe karakter destekli PDF fontları bulunamadı (Arial veya DejaVu Sans gerekli).')
  }
  cachedFontPaths = { regular, bold }
  return cachedFontPaths
}

export function registerPdfFonts(doc: PDFKit.PDFDocument, fonts: { regular: string; bold: string }) {
  doc.registerFont(FONT_REGULAR, fonts.regular)
  doc.registerFont(FONT_BOLD, fonts.bold)
}
