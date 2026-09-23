import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto'
import { prisma } from './db'
export const googleConfig = () => ({
  clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '',
  redirectUri: `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/api/crm/integrations/google/callback`,
})
export const googleReady = () =>
  !!(
    googleConfig().clientId &&
    googleConfig().clientSecret &&
    process.env.NEXTAUTH_URL &&
    process.env.CRM_INTEGRATION_KEY &&
    Buffer.from(process.env.CRM_INTEGRATION_KEY, 'base64').length === 32
  )
function key() {
  const k = Buffer.from(process.env.CRM_INTEGRATION_KEY || '', 'base64')
  if (k.length !== 32) throw new Error('Entegrasyon şifreleme anahtarı yapılandırılmamış')
  return k
}
export function encrypt(value: unknown) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv)
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
}
export function decrypt<T>(value: string): T {
  const raw = Buffer.from(value, 'base64'),
    decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12))
  decipher.setAuthTag(raw.subarray(12, 28))
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8'))
}
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
type Tokens = { access_token: string; refresh_token?: string; expiresAt: number }
export async function googleToken(userId: string) {
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: `google:${userId}` } })
  const data = row?.data as { encrypted?: string } | undefined
  if (!data?.encrypted) throw new Error('Önce Google Takvim hesabınızı bağlayın')
  const token = decrypt<Tokens>(data.encrypted)
  if (token.expiresAt > Date.now() + 60000) return token.access_token
  if (!token.refresh_token) throw new Error('Google bağlantısını yenileyin')
  const config = googleConfig()
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: token.refresh_token,
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) throw new Error('Google erişimi yenilenemedi; hesabı yeniden bağlayın')
  const next = await r.json()
  const encrypted = encrypt({ ...token, access_token: next.access_token, expiresAt: Date.now() + Number(next.expires_in) * 1000 })
  await prisma.crmAccessPolicy.update({ where: { id: row!.id }, data: { data: { ...data, encrypted } } })
  return String(next.access_token)
}
export const hepsiemlakReady = () => !!(process.env.HEPSIEMLAK_API_BASE_URL && process.env.HEPSIEMLAK_API_KEY && process.env.HEPSIEMLAK_EMAIL)
export async function hepsiemlakListings(page: number, status: string) {
  if (!hepsiemlakReady()) throw new Error('Hepsiemlak API erişimi sunucuda yapılandırılmamış')
  const base = new URL(process.env.HEPSIEMLAK_API_BASE_URL!)
  if (base.protocol !== 'https:' || base.username || base.password || !/(^|\.)(hemlak|hepsiemlak)\.com$/.test(base.hostname))
    throw new Error('Resmî Hepsiemlak API adresini yapılandırın')
  const url = (path: string) => `${base.href.replace(/\/$/, '')}${path}`
  const login = await fetch(url('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'NewWorldEmlakCRM' },
    body: JSON.stringify({
      email: process.env.HEPSIEMLAK_EMAIL,
      key: process.env.HEPSIEMLAK_API_KEY,
      ...(process.env.HEPSIEMLAK_PASSWORD ? { password: process.env.HEPSIEMLAK_PASSWORD } : {}),
    }),
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  })
  if (!login.ok) throw new Error(`Hepsiemlak bağlantısı kurulamadı (${login.status}). API anahtarı ve statik IP tanımını kontrol edin.`)
  const auth = await login.json()
  if (typeof auth.jwtToken !== 'string') throw new Error('Hepsiemlak geçerli erişim bilgisi döndürmedi')
  const response = await fetch(url(`/realty?status=${status}&page=${page}&size=50&sortField=UPDATED_DATE&sortDirection=DESC`), {
    headers: { Authorization: `Bearer ${auth.jwtToken}`, 'User-Agent': 'NewWorldEmlakCRM' },
    signal: AbortSignal.timeout(20000),
    redirect: 'error',
  })
  if (!response.ok) throw new Error(`Hepsiemlak ilanları alınamadı (${response.status})`)
  const data = await response.json()
  if (!Array.isArray(data.content)) throw new Error('Beklenmeyen Hepsiemlak yanıtı')
  return data as { content: Record<string, unknown>[]; page: number; totalPages: number; totalElements: number }
}
