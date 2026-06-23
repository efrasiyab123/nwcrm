import { access, copyFile, mkdir, readdir } from 'fs/promises'
import path from 'path'

let afmAssetsReady: Promise<void> | null = null

async function dirHasAfm(dir: string): Promise<boolean> {
  try {
    await access(path.join(dir, 'Helvetica.afm'))
    return true
  } catch {
    return false
  }
}

async function copyAfmFiles(srcDir: string, destDir: string): Promise<void> {
  await mkdir(destDir, { recursive: true })
  const files = await readdir(srcDir)
  await Promise.all(
    files
      .filter((f) => f.endsWith('.afm') || f.endsWith('.icc'))
      .map((f) => copyFile(path.join(srcDir, f), path.join(destDir, f)))
  )
}

/**
 * PDFKit standard font metrics (.afm) — Next.js production bundle'da kaybolur.
 * serverExternalPackages ile birlikte yedek olarak hedef klasörlere kopyalar.
 */
export async function ensurePdfkitAfmAssets(): Promise<void> {
  if (afmAssetsReady) return afmAssetsReady
  afmAssetsReady = (async () => {
    const cwd = process.cwd()
    const srcDir = path.join(cwd, 'node_modules', 'pdfkit', 'js', 'data')
    try {
      await access(srcDir)
    } catch {
      return
    }

    const destDirs = [
      path.join(cwd, '.cache', 'pdfkit-data'),
      path.join(cwd, '.next', 'server', 'vendor-chunks', 'data'),
      path.join(
        cwd,
        '.next',
        'server',
        'app',
        'api',
        'ekspertiz',
        'private-valuations',
        '[id]',
        'generate-pdf',
        'data'
      ),
    ]

    for (const destDir of destDirs) {
      if (await dirHasAfm(destDir)) continue
      try {
        await copyAfmFiles(srcDir, destDir)
      } catch {
        /* klasör yazılamıyorsa sonraki hedefi dene */
      }
    }
  })()
  return afmAssetsReady
}
