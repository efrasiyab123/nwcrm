import { prisma } from '@/lib/db'

/** Günlük kişisel ajanda notu (kullanıcı + gün başına tek kayıt) — veritabanında `AgendaNote` tablosu */
export const isValidDateKey = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

/** HTML'den düz metin (önizleme / boşluk kontrolü için) */
export const htmlToText = (html: string) =>
  html
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/blockquote)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

/** Editörden gelen HTML'deki tehlikeli içerikleri temizler (script, iframe, on* olayları, javascript: linkleri) */
export const sanitizeHtml = (html: string) =>
  html
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form|svg|math)\b[\s\S]*?(<\s*\/\s*\1\s*>|$)/gi, '')
    .replace(/<\s*\/?\s*(script|style|iframe|object|embed|link|meta|base|form|input|button|textarea|select|svg|math)\b[^>]*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*(javascript|vbscript|data):[^"']*\2/gi, '$1="#"')
    .replace(/(href|src)\s*=\s*(javascript|vbscript|data):[^\s>]*/gi, '$1="#"')

export async function getNote(userId: string, date: string) {
  return prisma.agendaNote.findUnique({ where: { userId_date: { userId, date } } })
}

/** Kullanıcının notları (en yeni gün önce) */
export async function listNotes(userId: string, opts: { from?: string; to?: string; q?: string } = {}) {
  const q = opts.q?.trim()
  return prisma.agendaNote.findMany({
    where: {
      userId,
      ...(opts.from || opts.to ? { date: { ...(opts.from ? { gte: opts.from } : {}), ...(opts.to ? { lte: opts.to } : {}) } } : {}),
      ...(q ? { content: { contains: q, mode: 'insensitive' as const } } : {}),
    },
    orderBy: { date: 'desc' },
    take: 500,
  })
}

/** Notu kaydeder; içerik boşsa o günün notunu siler */
export async function saveNote(userId: string, date: string, content: string) {
  content = sanitizeHtml(content)
  if (!htmlToText(content) && !/<(img|hr|li)\b/i.test(content)) {
    await prisma.agendaNote.deleteMany({ where: { userId, date } })
    return null
  }
  return prisma.agendaNote.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, content },
    update: { content },
  })
}
