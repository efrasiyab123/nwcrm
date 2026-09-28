import { NextRequest } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { chatEntries, chatJson, chatReply } from '@/lib/crm-assistant-conversations'

export const runtime = 'nodejs'
async function access(req: NextRequest) {
  const actor = await currentAccess(req)
  return actor && permits(actor, 'crm.musteri.goruntule') ? actor : null
}
export async function GET(req: NextRequest) {
  const actor = await access(req)
  if (!actor) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const id = req.nextUrl.searchParams.get('id')
  if (!id) {
    const before = req.nextUrl.searchParams.get('before')
    const cursor = before ? new Date(before) : null
    if (cursor && !Number.isFinite(cursor.getTime())) return chatReply({ error: 'Geçersiz tarih.' }, 400)
    const conversations = await prisma.assistantConversation.findMany({ where: { userId: actor.id, ...(cursor ? { updatedAt: { lt: cursor } } : {}) }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 30, select: { id: true, title: true, updatedAt: true, status: true } })
    return chatReply({ conversations, next: conversations.length === 30 ? conversations.at(-1)!.updatedAt.toISOString() : null })
  }
  let conversation = await prisma.assistantConversation.findFirst({ where: { id, userId: actor.id } })
  if (!conversation) return chatReply({ error: 'Sohbet bulunamadı.' }, 404)
  if (['running', 'committing'].includes(conversation.status) && conversation.startedAt && Date.now() - conversation.startedAt.getTime() > 240000) {
    const messages = [...chatEntries(conversation.messages), { role: 'assistant', content: 'İşlem kesilmiş olabilir. Kayıt istediyseniz yeniden göndermeden önce CRM listesini kontrol edin.' }]
    await prisma.assistantConversation.updateMany({ where: { id, userId: actor.id, status: conversation.status, startedAt: conversation.startedAt }, data: { messages: chatJson(messages), status: 'idle', startedAt: null } })
    conversation = await prisma.assistantConversation.findUniqueOrThrow({ where: { id } })
  }
  const attachments = await prisma.assistantAttachment.findMany({ where: { conversationId: id, propertyId: null, removed: false }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], select: { id: true, originalName: true } })
  return chatReply({ conversation, attachments })
}
export async function POST(req: NextRequest) {
  const actor = await access(req)
  if (!actor) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const conversation = await prisma.assistantConversation.create({ data: { userId: actor.id } })
  return chatReply({ conversation }, 201)
}
export async function PATCH(req: NextRequest) {
  const actor = await access(req)
  if (!actor) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const body = await req.json().catch(() => ({}))
  if (typeof body.id === 'string' && body.action === 'cancel') {
    const row = await prisma.assistantConversation.findFirst({ where: { id: body.id, userId: actor.id } })
    if (!row) return chatReply({ error: 'Sohbet bulunamadı.' }, 404)
    if (row.status === 'committing') return chatReply({ error: 'Kayıt işlemi başladı; bu aşamada durdurulamıyor. Sonuç birazdan gösterilecek.' }, 409)
    if (row.status !== 'running') return chatReply({ ok: true })
    const changed = await prisma.assistantConversation.updateMany({ where: { id: row.id, userId: actor.id, status: 'running', startedAt: row.startedAt }, data: { status: 'idle', startedAt: null, messages: chatJson([...chatEntries(row.messages), { role: 'assistant', content: 'İşlem iptal edildi. Bu istekten yeni kayıt oluşturulmadı.' }]) } })
    return changed.count ? chatReply({ ok: true }) : chatReply({ error: 'İşlem tamamlanma aşamasına geçti. Sonucu kontrol edin.' }, 409)
  }
  if (typeof body.id !== 'string' || typeof body.token !== 'string') return chatReply({ error: 'Geçersiz istek.' }, 400)
  const chat = await prisma.assistantConversation.findFirst({ where: { id: body.id, userId: actor.id, status: 'idle' } })
  if (!chat) return chatReply({ error: 'Sohbet bulunamadı veya meşgul.' }, 409)
  const messages = chatEntries(chat.messages).map(e => e.draft?.token === body.token ? { ...e, cancelled: true } : e)
  const changed = await prisma.assistantConversation.updateMany({ where: { id: chat.id, updatedAt: chat.updatedAt, status: 'idle' }, data: { messages: chatJson(messages) } })
  return chatReply({ ok: !!changed.count })
}
