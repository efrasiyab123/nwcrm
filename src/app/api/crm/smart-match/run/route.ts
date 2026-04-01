import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { runSmartMatch } from '@/lib/smart-match/engine'

async function isAuthorized(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  return Boolean(token?.id || token?.sub)
}

export async function POST(req: NextRequest) {
  try {
    const ok = await isAuthorized(req)
    if (!ok) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

    const result = await runSmartMatch(30)
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('SmartMatch run error:', error)
    if (error instanceof Error && error.message === 'SMART_MATCH_NOT_READY') {
      return NextResponse.json({ error: 'Akilli eslesme modulu henuz hazir degil' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Eslesme hesaplanamadi' }, { status: 500 })
  }
}
