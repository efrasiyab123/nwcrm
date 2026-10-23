import { prisma } from '@/lib/db'

/** Günlük kişisel ajanda notu (kullanıcı + gün başına tek kayıt) — veritabanında `AgendaNote` tablosu */
export const isValidDateKey = (d: unknown): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)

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
  if (!content.trim()) {
    await prisma.agendaNote.deleteMany({ where: { userId, date } })
    return null
  }
  return prisma.agendaNote.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, content },
    update: { content },
  })
}
