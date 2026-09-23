import { NextRequest, NextResponse } from 'next/server'
import { currentAccess } from '@/lib/access-control'
import { googleConfig, encrypt, decrypt, hash } from '@/lib/crm-integrations'
import { prisma } from '@/lib/db'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  const state = req.nextUrl.searchParams.get('state') || '',
    code = req.nextUrl.searchParams.get('code') || ''
  const key = `oauth-state:${hash(state)}`
  const row = await prisma.crmAccessPolicy.findUnique({ where: { id: key } }),
    data = row?.data as { userId: string; encrypted: string; expiresAt: number } | undefined
  if (!code || !data || data.userId !== actor.id || data.expiresAt < Date.now())
    return NextResponse.json({ error: 'Bağlantı isteği geçersiz veya süresi dolmuş' }, { status: 400 })
  const used = await prisma.crmAccessPolicy.deleteMany({ where: { id: key } })
  if (used.count !== 1) return NextResponse.json({ error: 'Bağlantı isteği kullanılmış' }, { status: 400 })
  const config = googleConfig()
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code',
      code_verifier: decrypt<{ verifier: string }>(data.encrypted).verifier,
    }),
    signal: AbortSignal.timeout(15000),
  })
  if (!r.ok) return NextResponse.json({ error: 'Google bağlantısı tamamlanamadı; yeniden deneyin' }, { status: 502 })
  const token = await r.json()
  if (typeof token.access_token !== 'string' || typeof token.refresh_token !== 'string')
    return NextResponse.json({ error: 'Kalıcı takvim erişimi verilmedi; bağlantıyı yeniden başlatın' }, { status: 400 })
  const encrypted = encrypt({ ...token, expiresAt: Date.now() + Number(token.expires_in) * 1000 })
  await prisma.crmAccessPolicy.upsert({
    where: { id: `google:${actor.id}` },
    create: { id: `google:${actor.id}`, data: { encrypted } },
    update: { data: { encrypted } },
  })
  return NextResponse.redirect(new URL('/panel/crm/satis-merkezi?integration=google', config.redirectUri))
}
