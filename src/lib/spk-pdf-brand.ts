import { accessSync, readFileSync } from 'fs'
import path from 'path'

/** New World Emlak kurumsal renk paleti */
export const BRAND = {
  navy: '#0f1f3d',
  primary: '#1e4a8a',
  medium: '#2d6cb5',
  light: '#d9e8f7',
  pale: '#eef4fb',
  accent: '#4a90d9',
  border: '#9bb8d9',
  text: '#1a2e4a',
  textMuted: '#4a6080',
  white: '#ffffff',
} as const

export const PDF_COMPANY_NAME = 'New World Emlak'

/** Antetli kağıt alt bilgi — tek yerden düzenlenir */
export const PDF_LETTERHEAD = {
  phone: '0 501 240 90 40',
  email: 'info@newworldemlak.com.tr',
  website: 'www.newworldemlak.com.tr',
  addressLine: 'Konya · Gayrimenkul Değerleme ve Danışmanlık Hizmetleri',
} as const

export function letterheadFooterLine(): string {
  const { phone, email, website } = PDF_LETTERHEAD
  return `${PDF_COMPANY_NAME}  |  Tel: ${phone}  |  ${email}  |  ${website}`
}

let cachedLogo: Buffer | null | undefined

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

/** PDF için logo — public/images veya assets klasöründen */
export function resolvePdfLogo(): Buffer | null {
  if (cachedLogo !== undefined) return cachedLogo
  const cwd = process.cwd()
  const logoPath = firstExisting(
    path.join(cwd, 'public', 'images', 'nwe-logo.png'),
    path.join(cwd, 'public', 'images', 'logo-dark.png'),
    path.join(cwd, 'src', 'assets', 'images', 'logo-dark.png'),
    path.join(cwd, 'src', 'assets', 'images', 'logo-light.png')
  )
  if (!logoPath) {
    cachedLogo = null
    return null
  }
  try {
    cachedLogo = readFileSync(logoPath)
    return cachedLogo
  } catch {
    cachedLogo = null
    return null
  }
}
