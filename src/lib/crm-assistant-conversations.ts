import { Prisma } from '@prisma/client'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from './db'
import { currentAccess, permits } from './access-control'

export type ChatPhoto = { id: string; name: string }
export type ChatEntry = {
  workflow?: string[]; id?: string; role: 'user' | 'assistant'; content: string; error?: string
  cards?: { title: string; href: string; image?: string | null; summary: string; score?: number }[]
  links?: { label: string; href: string }[]; searchLink?: string
  draft?: { fields?: Record<string, string>; title: string; when: string; customerName?: string; participantName?: string; token: string; saveLabel?: string; hint?: string }
  saved?: boolean; cancelled?: boolean; photos?: ChatPhoto[]
}
export const chatReply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
export const chatEntries = (value: Prisma.JsonValue) => Array.isArray(value) ? value as unknown as ChatEntry[] : []
export const chatJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue

// Store the request before executing it. Reloading only reads/polls; it never repeats a write.
export async function persistedAssistant(req: NextRequest, execute: (request: NextRequest) => Promise<NextResponse>) {
  const actor = await currentAccess(req)
  if (!actor) return chatReply({ error: 'Oturum gerekli.' }, 401)
  if (!permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişim yetkiniz yok.' }, 403)
  const raw = await req.text()
  if (Buffer.byteLength(raw) > 96000) return chatReply({ error: 'Mesaj çok uzun.' }, 413)
  let body
  try { body = JSON.parse(raw) } catch { return chatReply({ error: 'Geçersiz istek.' }, 400) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return chatReply({ error: 'Geçersiz istek.' }, 400)
  if (!body.conversationId) return execute(new NextRequest(req.url, { method: 'POST', headers: req.headers, body: raw }))
  if (typeof body.conversationId !== 'string' || typeof body.requestId !== 'string' || !/^[\w-]{8,80}$/.test(body.requestId)) return chatReply({ error: 'Geçersiz sohbet isteği.' }, 400)
  if (!body.confirmToken && (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 12000)) return chatReply({ error: '1–12000 karakterlik bir mesaj yazın.' }, 400)
  const chat = await prisma.assistantConversation.findFirst({ where: { id: body.conversationId, userId: actor.id } })
  if (!chat) return chatReply({ error: 'Sohbet bulunamadı.' }, 404)
  const previous = chatEntries(chat.messages)
  if (previous.some(e => e.id === body.requestId)) return chatReply({ conversation: chat })
  if (previous.length >= 200) return chatReply({ error: 'Bu sohbet doldu. Yeni bir sohbet açın; eski konuşma geçmişte kalır.' }, 400)
  if (body.confirmToken && !previous.some(e => e.draft?.token === body.confirmToken && !e.saved && !e.cancelled)) return chatReply({ error: 'Bu sohbette açık bir işlem taslağı yok.' }, 400)
  const pendingPhotos = await prisma.assistantAttachment.findMany({ where: { conversationId: chat.id, propertyId: null, removed: false }, select: { id: true, originalName: true } })
  const userEntry: ChatEntry = { id: body.requestId, role: 'user', content: body.confirmToken ? 'Taslağı kaydet.' : body.message.trim(), photos: body.confirmToken ? [] : pendingPhotos.map(p => ({ id: p.id, name: p.originalName })) }
  const messages = [...previous.map(e => !body.confirmToken && e.draft ? { ...e, cancelled: true } : e), userEntry]
  const runStarted = new Date()
  const claimed = await prisma.assistantConversation.updateMany({ where: { id: chat.id, userId: actor.id, status: 'idle', updatedAt: chat.updatedAt }, data: { messages: chatJson(messages), status: 'running', startedAt: runStarted, ...(previous.length ? {} : { title: userEntry.content.slice(0, 70) }) } })
  if (!claimed.count) return chatReply({ error: 'Bu sohbette bir işlem sürüyor. Yanıt gelince devam edebilirsiniz.' }, 409)
  try {
    const history = previous.slice(-8).map(e => ({ role: e.role, content: [e.content, ...(e.links || []).slice(0, 5).map(link => link.label), e.draft ? `${e.draft.title}: ${e.draft.when}` : ''].filter(Boolean).join('\n').slice(0, 1500) }))
    const headers = new Headers(req.headers); headers.delete('content-length')
    const response = await execute(new NextRequest(req.url, { method: 'POST', headers, body: JSON.stringify({ message: body.message, confirmToken: body.confirmToken, history, conversationId: chat.id, runStarted: runStarted.toISOString(), pageContext: body.pageContext, reviseToken: body.reviseToken, fields: body.fields, planWorkflow: body.planWorkflow }) }))
    const answer = await response.json()
    const saved = messages.map(e => body.confirmToken && response.ok && e.draft?.token === body.confirmToken ? { ...e, saved: true } : e)
    saved.push({ ...answer, role: 'assistant', content: answer.message || answer.error || 'İstek tamamlanamadı.' })
    const completed = await prisma.assistantConversation.updateMany({ where: { id: chat.id, startedAt: runStarted, status: { in: ['running', 'committing'] } }, data: { messages: chatJson(saved), status: 'idle', startedAt: null } })
    const result = await prisma.assistantConversation.findUniqueOrThrow({ where: { id: chat.id } })
    return chatReply({ conversation: result, ...(completed.count && response.ok && answer.navigateTo ? { navigateTo: answer.navigateTo } : {}) })
  } catch {
    messages.push({ role: 'assistant', content: 'İşlemin sonucu doğrulanamadı. Bir kayıt istediyseniz yeniden göndermeden önce CRM listesini kontrol edin.', error: 'İşlem kesildi.' })
    await prisma.assistantConversation.updateMany({ where: { id: chat.id, startedAt: runStarted, status: { in: ['running', 'committing'] } }, data: { messages: chatJson(messages), status: 'idle', startedAt: null } })
    return chatReply({ error: 'İstek tamamlanamadı. Sohbet geçmişini yeniden açın.' }, 503)
  }
}
