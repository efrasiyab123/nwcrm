import { NextRequest, NextResponse } from 'next/server'
import { trackVisit } from '@/lib/site-analytics'

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      path?: string
      referrer?: string
      sessionId?: string
    }

    if (!body.path || !body.sessionId) {
      return NextResponse.json({ error: 'Eksik alan' }, { status: 400 })
    }

    await trackVisit({
      ts: new Date().toISOString(),
      path: body.path,
      referrer: body.referrer || undefined,
      sessionId: body.sessionId,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Visit tracking error:', error)
    return NextResponse.json({ error: 'Kayit basarisiz' }, { status: 500 })
  }
}
