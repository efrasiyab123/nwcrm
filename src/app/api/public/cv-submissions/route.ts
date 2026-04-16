import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

const RATE_LIMIT_MAX = 12
const RATE_LIMIT_WINDOW_MS = 60_000
const rateLimitBucket = new Map<string, { count: number; resetAt: number }>()

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return req.headers.get('x-real-ip') || 'unknown'
}

function applyRateLimit(clientKey: string): boolean {
  const now = Date.now()
  const current = rateLimitBucket.get(clientKey)

  if (!current || current.resetAt <= now) {
    rateLimitBucket.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return true
  }

  if (current.count >= RATE_LIMIT_MAX) return false
  current.count += 1
  return true
}

function normalizeUrl(value: unknown): string | null {
  const text = String(value || '').trim()
  if (!text) return null
  if (!/^https?:\/\//i.test(text)) return null
  return text
}

export async function POST(req: NextRequest) {
  const clientIp = getClientIp(req)
  if (!applyRateLimit(clientIp)) {
    return NextResponse.json({ error: 'Çok fazla istek gönderdiniz, lütfen tekrar deneyin.' }, { status: 429 })
  }

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>

    const fullName = String(body.fullName || '').trim()
    const phone = String(body.phone || '').trim()
    const email = String(body.email || '').trim()
    const city = String(body.city || '').trim()
    const position = String(body.position || '').trim()
    const experienceRaw = String(body.experienceYears || '').trim()
    const linkedinUrl = normalizeUrl(body.linkedinUrl)
    const portfolioUrl = normalizeUrl(body.portfolioUrl)
    const coverLetter = String(body.coverLetter || '').trim()
    const cvFileUrl = String(body.cvFileUrl || '').trim()
    const cvOriginalFileName = String(body.cvOriginalFileName || '').trim()

    if (!fullName) return NextResponse.json({ error: 'Ad Soyad zorunludur.' }, { status: 400 })
    if (!phone) return NextResponse.json({ error: 'Telefon zorunludur.' }, { status: 400 })
    if (!cvFileUrl || !cvFileUrl.startsWith('/')) {
      return NextResponse.json({ error: 'Geçerli bir CV dosyası yükleyin.' }, { status: 400 })
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'E-posta formatı geçersiz.' }, { status: 400 })
    }

    const experienceYears =
      experienceRaw && Number.isFinite(Number(experienceRaw)) ? Math.max(0, Math.trunc(Number(experienceRaw))) : null

    const created = await prisma.cvSubmission.create({
      data: {
        fullName,
        phone,
        email: email || null,
        city: city || null,
        position: position || null,
        experienceYears,
        linkedinUrl,
        portfolioUrl,
        coverLetter: coverLetter || null,
        cvFileUrl,
        cvOriginalFileName: cvOriginalFileName || null,
      },
      select: { id: true, createdAt: true },
    })

    return NextResponse.json({ success: true, id: created.id, createdAt: created.createdAt }, { status: 201 })
  } catch (error) {
    console.error('Create cv submission error:', error)
    return NextResponse.json({ error: 'Başvuru kaydedilemedi.' }, { status: 500 })
  }
}
