import { createHash, randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, permits } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { chatReply, chatEntries, chatJson } from '@/lib/crm-assistant-conversations'

export const runtime = 'nodejs'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const attachment = await prisma.assistantAttachment.findFirst({ where: { id: req.nextUrl.searchParams.get('id') || '', conversation: { userId: actor.id } } })
  if (!attachment) return chatReply({ error: 'Fotoğraf bulunamadı.' }, 404)
  const media = await prisma.storedMedia.findUnique({ where: { mediaKey: attachment.mediaKey } })
  if (!media) return chatReply({ error: 'Fotoğraf bulunamadı.' }, 404)
  const preview = await sharp(media.content).resize({ width: 400, withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer()
  return new NextResponse(new Uint8Array(preview), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
}
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule') || !permits(actor, 'ilan.ekle')) return chatReply({ error: 'İlan ekleme yetkisi gerekli.' }, 403)
  if (Number(req.headers.get('content-length') || 0) > 11 * 1024 * 1024) return chatReply({ error: 'Fotoğraf en fazla 10 MB olabilir.' }, 413)
  const form = await req.formData().catch(() => null)
  const file = form?.get('file'), id = form?.get('conversationId')
  if (!(file instanceof File) || typeof id !== 'string' || !file.size || file.size > 10 * 1024 * 1024) return chatReply({ error: 'En fazla 10 MB büyüklüğünde bir fotoğraf seçin.' }, 400)
  const chat = await prisma.assistantConversation.findFirst({ where: { id, userId: actor.id, status: 'idle' } })
  if (!chat) return chatReply({ error: 'Sohbet bulunamadı veya işlem sürüyor.' }, 409)
  let content: Buffer
  try {
    content = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40000000, animated: false }).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
  } catch { return chatReply({ error: 'Bu fotoğraf açılamadı. JPG, PNG veya WebP deneyin.' }, 400) }
  const result = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`
    const current = await tx.assistantConversation.findFirst({ where: { id, userId: actor.id, status: 'idle' } })
    if (!current) return null
    if (await tx.assistantAttachment.count({ where: { conversationId: id } }) >= 30) return null
    const claimed = await tx.assistantConversation.updateMany({ where: { id, updatedAt: current.updatedAt, status: 'idle' }, data: { messages: chatJson(chatEntries(current.messages).map(e => e.draft && !e.saved ? { ...e, cancelled: true } : e)) } })
    if (!claimed.count) return null
    const existing = await tx.assistantAttachment.findMany({ where: { conversationId: id, propertyId: null, removed: false } })
    const hash = createHash('sha256').update(content).digest('hex')
    for (const item of existing) {
      const stored = await tx.storedMedia.findUnique({ where: { mediaKey: item.mediaKey }, select: { content: true } })
      if (stored && createHash('sha256').update(stored.content).digest('hex') === hash) return { id: item.id, originalName: item.originalName }
    }
    const mediaKey = `db_${randomUUID()}.jpg`
    const originalName = file.name.slice(0, 180)
    await tx.storedMedia.create({ data: { mediaKey, originalName, mimeType: 'image/jpeg', size: content.length, content: new Uint8Array(content) } })
    return tx.assistantAttachment.create({ data: { conversationId: id, mediaKey, originalName, position: existing.length ? Math.max(...existing.map(p => p.position)) + 1 : 0 }, select: { id: true, originalName: true } })
  })
  return result ? chatReply({ attachment: result }, 201) : chatReply({ error: 'Sohbet meşgul veya 30 fotoğraf sınırına ulaşıldı. Yeni sohbet açabilirsiniz.' }, 409)
}
export async function DELETE(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'crm.musteri.goruntule')) return chatReply({ error: 'CRM erişimi gerekli.' }, 403)
  const id = req.nextUrl.searchParams.get('id') || ''
  const updated = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
    const attachment = await tx.assistantAttachment.findFirst({ where: { id, propertyId: null, conversation: { userId: actor.id, status: 'idle' } }, include: { conversation: true } })
    if (!attachment) return false
    const chat = attachment.conversation
    const claimed = await tx.assistantConversation.updateMany({ where: { id: chat.id, updatedAt: chat.updatedAt, status: 'idle' }, data: { messages: chatJson(chatEntries(chat.messages).map(e => e.draft && !e.saved ? { ...e, cancelled: true } : e)) } })
    if (!claimed.count) return false
    await tx.assistantAttachment.update({ where: { id }, data: { removed: true } })
    return true
  })
  return updated ? chatReply({ ok: true }) : chatReply({ error: 'Fotoğraf kaldırılamadı.' }, 409)
}

export async function PATCH(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !permits(actor, 'ilan.ekle')) return chatReply({ error: 'İlan ekleme yetkisi gerekli.' }, 403)
  const b = await req.json().catch(() => ({}))
  if (typeof b.conversationId !== 'string' || !Array.isArray(b.ids) || b.ids.length > 30 || !b.ids.every((id: unknown) => typeof id === 'string') || new Set(b.ids).size !== b.ids.length) return chatReply({ error: 'Geçersiz sıralama.' }, 400)
  const ok = await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(823745)`
    const chat = await tx.assistantConversation.findFirst({ where: { id: b.conversationId, userId: actor.id, status: 'idle' } })
    if (!chat) return false
    const rows = await tx.assistantAttachment.findMany({ where: { conversationId: chat.id, propertyId: null, removed: false }, select: { id: true } })
    if (rows.length !== b.ids.length || rows.some(r => !b.ids.includes(r.id))) return false
    const claimed = await tx.assistantConversation.updateMany({ where: { id: chat.id, updatedAt: chat.updatedAt, status: 'idle' }, data: { messages: chatJson(chatEntries(chat.messages).map(e => e.draft && !e.saved ? { ...e, cancelled: true } : e)) } })
    if (!claimed.count) return false
    for (let i=0;i<b.ids.length;i++) await tx.assistantAttachment.update({ where: { id: b.ids[i] }, data: { position: i } })
    return true
  })
  return ok ? chatReply({ ok }) : chatReply({ error: 'Fotoğraflar değişti veya sohbet meşgul.' }, 409)
}
