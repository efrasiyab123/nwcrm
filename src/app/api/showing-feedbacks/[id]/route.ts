import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, isAdmin, permits } from '@/lib/access-control'
import { parseShowingFeedbackInput, serializeShowingFeedback, showingFeedbackOfficeWhere, showingFeedbackSelect } from '@/lib/showing-feedback'

async function load(req: NextRequest, id: string) {
  const member = await currentAccess(req)
  if (!member) return { error: NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 }) }
  if (!permits(member, 'ilan.goruntule')) return { error: NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 }) }
  const row = await prisma.showingFeedback.findFirst({ where: { id, ...showingFeedbackOfficeWhere(member) }, select: { id: true, createdById: true } })
  if (!row) return { error: NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 }) }
  // Kaydı giren danışman veya ofis yöneticisi değiştirebilir.
  if (row.createdById !== member.id && !isAdmin(member.role) && member.role !== 'Manager')
    return { error: NextResponse.json({ error: 'Bu kaydı yalnızca giren danışman veya yönetici değiştirebilir' }, { status: 403 }) }
  return { member, row }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await load(req, id)
  if ('error' in r) return r.error
  let input
  try {
    input = parseShowingFeedbackInput(await req.json().catch(() => null))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz veri' }, { status: 400 })
  }
  const row = await prisma.showingFeedback.update({ where: { id }, data: input, select: showingFeedbackSelect })
  return NextResponse.json({ item: serializeShowingFeedback(row) })
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = await load(req, id)
  if ('error' in r) return r.error
  await prisma.showingFeedback.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
