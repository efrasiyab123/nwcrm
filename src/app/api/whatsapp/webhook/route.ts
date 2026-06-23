import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge || '', { status: 200 })
  }
  return NextResponse.json({ error: 'Doğrulama başarısız' }, { status: 403 })
}

export async function POST(req: NextRequest) {
  const payload = (await req.json().catch(() => null)) as any
  const statuses = payload?.entry?.flatMap((entry: any) =>
    (entry?.changes || []).flatMap((change: any) => change?.value?.statuses || [])
  )

  if (!Array.isArray(statuses) || statuses.length === 0) {
    return NextResponse.json({ ok: true, updated: 0 })
  }

  let updated = 0
  for (const statusItem of statuses) {
    const messageId = String(statusItem?.id || '').trim()
    const status = String(statusItem?.status || '').toUpperCase()
    if (!messageId || !status) continue

    const mapped =
      status === 'DELIVERED' ? 'DELIVERED' : status === 'READ' ? 'READ' : status === 'FAILED' ? 'FAILED' : 'SENT'

    const result = await prisma.whatsappMessageLog.updateMany({
      where: { messageId },
      data: {
        status: mapped,
        errorMessage: mapped === 'FAILED' ? String(statusItem?.errors?.[0]?.title || 'Webhook failed status') : null,
        webhookPayload: statusItem,
      },
    })
    updated += result.count
  }

  return NextResponse.json({ ok: true, updated })
}
