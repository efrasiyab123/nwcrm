import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { getNote, isValidDateKey, listNotes, saveNote } from '@/lib/agenda-store'

export const dynamic = 'force-dynamic'

async function getCurrentUserId(req: NextRequest): Promise<string | null> {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = token?.id ?? token?.sub
  return typeof id === 'string' && id ? id : null
}

/**
 * GET /api/ajanda?date=YYYY-MM-DD          -> o günün notu
 * GET /api/ajanda?from=..&to=..&q=arama    -> not listesi (önizleme)
 */
export async function GET(req: NextRequest) {
  const userId = await getCurrentUserId(req)
  if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

  const sp = req.nextUrl.searchParams
  const date = sp.get('date')
  if (date) {
    if (!isValidDateKey(date)) return NextResponse.json({ error: 'Geçersiz tarih' }, { status: 400 })
    return NextResponse.json({ note: await getNote(userId, date) })
  }

  const from = sp.get('from') || undefined
  const to = sp.get('to') || undefined
  const q = sp.get('q') || undefined
  const notes = await listNotes(userId, { from, to, q })
  return NextResponse.json({
    notes: notes.map((n) => ({
      date: n.date,
      preview: n.content.replace(/\s+/g, ' ').trim().slice(0, 140),
      updatedAt: n.updatedAt,
    })),
  })
}

/** PUT { date, content } -> kaydet (boş içerik o günün notunu siler) */
export async function PUT(req: NextRequest) {
  const userId = await getCurrentUserId(req)
  if (!userId) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })

  const body = (await req.json().catch(() => ({}))) as { date?: string; content?: string }
  if (!isValidDateKey(body.date)) return NextResponse.json({ error: 'Geçersiz tarih' }, { status: 400 })
  const content = typeof body.content === 'string' ? body.content.slice(0, 50000) : ''

  try {
    const note = await saveNote(userId, body.date, content)
    return NextResponse.json({ note })
  } catch (error) {
    console.error('Ajanda PUT error:', error)
    return NextResponse.json({ error: 'Not kaydedilemedi' }, { status: 500 })
  }
}
