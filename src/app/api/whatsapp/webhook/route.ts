import { ingestCrmLead } from '@/lib/crm-intake'
import { createHmac, timingSafeEqual } from 'node:crypto'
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
  const secret = process.env.WHATSAPP_APP_SECRET
  if (!secret) return NextResponse.json({ error: 'Webhook imza anahtarı yapılandırılmamış' }, { status: 503 })
  const raw = await req.text()
  const signature = req.headers.get('x-hub-signature-256') || ''
  const expected = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex')
  if (signature.length !== expected.length || !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return NextResponse.json({ error: 'Geçersiz imza' }, { status: 403 })
  let payload: any
  try { payload = JSON.parse(raw) } catch { return NextResponse.json({ error: 'Geçersiz içerik' }, { status: 400 }) }
  for (const entry of payload?.entry || []) for (const change of entry?.changes || []) for (const message of change?.value?.messages || []) {
    const name = change?.value?.contacts?.find((c: any) => c.wa_id === message.from)?.profile?.name || message.from
    if (message.id && message.from) await ingestCrmLead({ name: String(name), phone: String(message.from), source: 'WhatsApp', message: String(message.text?.body || '[Medya / diğer mesaj]'), externalId: String(message.id) })
  }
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
