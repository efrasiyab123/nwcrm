import { NextRequest, NextResponse } from 'next/server'
import { randomBytes } from 'node:crypto'
import { currentAccess } from '@/lib/access-control'
import { googleConfig, googleReady, encrypt, hash } from '@/lib/crm-integrations'
import { prisma } from '@/lib/db'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!googleReady()) return NextResponse.json({ error: 'Google Takvim OAuth ve şifreleme ayarları sunucuda gerekli' }, { status: 503 })
  const state = randomBytes(32).toString('base64url'),
    verifier = randomBytes(48).toString('base64url')
  await prisma.crmAccessPolicy.create({
    data: { id: `oauth-state:${hash(state)}`, data: { userId: actor.id, encrypted: encrypt({ verifier }), expiresAt: Date.now() + 600000 } },
  })
  const config = googleConfig(),
    url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.events.readonly',
    access_type: 'offline',
    prompt: 'consent',
    state,
    code_challenge: Buffer.from(hash(verifier), 'hex').toString('base64url'),
    code_challenge_method: 'S256',
  }).toString()
  return NextResponse.redirect(url)
}
