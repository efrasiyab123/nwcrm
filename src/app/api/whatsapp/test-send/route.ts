import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'
import { getWhatsappConfig, normalizePhone, sendSimpleTemplate } from '@/lib/whatsapp'

async function requireAdmin(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  const role = String((typeof token?.role === 'string' ? token.role : 'User') || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  return { id, isAdmin }
}

export async function POST(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const body = (await req.json().catch(() => ({}))) as {
    toPhone?: string
    templateName?: string
    languageCode?: string
    bodyParams?: string[]
  }

  const toPhone = normalizePhone(body.toPhone || '')
  const templateName = String(body.templateName || '').trim()
  const languageCode = String(body.languageCode || 'en_US').trim() || 'en_US'
  const bodyParams = Array.isArray(body.bodyParams) ? body.bodyParams.map((x) => String(x)) : []

  if (!templateName) return NextResponse.json({ error: 'Template adı zorunlu' }, { status: 400 })
  if (toPhone.length < 10) return NextResponse.json({ error: 'Geçerli bir WhatsApp numarası girin' }, { status: 400 })

  const config = await getWhatsappConfig()
  const result = await sendSimpleTemplate(config, { toPhone, templateName, languageCode, bodyParams })

  await prisma.whatsappMessageLog.create({
    data: {
      toPhone,
      templateName,
      status: result.ok ? 'SENT' : 'FAILED',
      messageId: result.messageId || null,
      errorMessage: result.ok ? null : result.error || 'Bilinmeyen hata',
      responseJson: result.response ? (result.response as object) : undefined,
      createdByUserId: me.id,
    },
  })

  if (!result.ok) {
    return NextResponse.json({ error: result.error || 'Gönderilemedi', detail: result.response }, { status: 502 })
  }

  return NextResponse.json({ ok: true, messageId: result.messageId })
}
