import { NextRequest, NextResponse } from 'next/server'
import { getToken } from 'next-auth/jwt'
import { prisma } from '@/lib/db'

async function requireAdmin(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET })
  const id = typeof token?.id === 'string' ? token.id : typeof token?.sub === 'string' ? token.sub : null
  const role = String((typeof token?.role === 'string' ? token.role : 'User') || '').toLowerCase()
  const isAdmin = role === 'admin' || role === 'superadmin'
  return { id, isAdmin }
}

function maskToken(token: string) {
  if (!token) return ''
  if (token.length <= 8) return '••••'
  return `${token.slice(0, 4)}••••${token.slice(-4)}`
}

export async function GET(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const rows = await prisma.whatsappSetting.findMany({ orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }] })
  const row = rows[0]
  return NextResponse.json({
    id: row?.id || null,
    accessTokenMasked: maskToken(row?.accessToken || ''),
    hasAccessToken: Boolean(row?.accessToken),
    phoneNumberId: row?.phoneNumberId || '',
    businessAccountId: row?.businessAccountId || '',
    apiVersion: row?.apiVersion || 'v23.0',
    defaultLanguage: row?.defaultLanguage || 'tr',
    profileName: row?.profileName || 'test',
    isActive: Boolean(row?.isActive),
    profiles: rows.map((item) => ({
      id: item.id,
      profileName: item.profileName,
      isActive: item.isActive,
      hasAccessToken: Boolean(item.accessToken),
      phoneNumberId: item.phoneNumberId || '',
      apiVersion: item.apiVersion || 'v23.0',
      defaultLanguage: item.defaultLanguage || 'tr',
      accessTokenMasked: maskToken(item.accessToken || ''),
    })),
  })
}

export async function POST(req: NextRequest) {
  const me = await requireAdmin(req)
  if (!me.id || !me.isAdmin) return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })

  const body = (await req.json().catch(() => ({}))) as {
    id?: string
    accessToken?: string
    phoneNumberId?: string
    businessAccountId?: string
    apiVersion?: string
    defaultLanguage?: string
    profileName?: string
    isActive?: boolean
  }
  const profileName = String(body.profileName || 'test').trim() || 'test'
  const existing = body.id
    ? await prisma.whatsappSetting.findUnique({ where: { id: String(body.id) } })
    : await prisma.whatsappSetting.findFirst({ where: { profileName }, orderBy: { updatedAt: 'desc' } })

  // Boş access token gönderilirse mevcut değer korunur (maskeli alan geri yazılmasın diye).
  const accessToken =
    body.accessToken && body.accessToken.trim() && !body.accessToken.includes('••••')
      ? body.accessToken.trim()
      : existing?.accessToken || ''

  const data = {
    profileName,
    accessToken,
    phoneNumberId: String(body.phoneNumberId || '').trim(),
    businessAccountId: body.businessAccountId ? String(body.businessAccountId).trim() : null,
    apiVersion: String(body.apiVersion || 'v23.0').trim() || 'v23.0',
    defaultLanguage: String(body.defaultLanguage || 'tr').trim() || 'tr',
    isActive: Boolean(body.isActive),
  }

  if (data.isActive) {
    await prisma.whatsappSetting.updateMany({ where: { isActive: true }, data: { isActive: false } })
  }

  const saved = existing
    ? await prisma.whatsappSetting.update({ where: { id: existing.id }, data })
    : await prisma.whatsappSetting.create({ data })

  return NextResponse.json({ id: saved.id, ok: true })
}
