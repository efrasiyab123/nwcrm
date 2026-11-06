import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { currentAccess, permits } from '@/lib/access-control'
import { parseShowingFeedbackInput, serializeShowingFeedback, showingFeedbackOfficeWhere, showingFeedbackSelect } from '@/lib/showing-feedback'

/** Bu ilanın gösterim değerlendirmeleri (yalnızca kendi ofisinin kayıtları). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  const { id } = await params
  const rows = await prisma.showingFeedback.findMany({
    where: { propertyId: id, ...showingFeedbackOfficeWhere(member) },
    orderBy: [{ showingDate: 'desc' }, { createdAt: 'desc' }],
    take: 200,
    select: showingFeedbackSelect,
  })
  return NextResponse.json({ items: rows.map(serializeShowingFeedback) })
}

/** Elle doldurulmuş formu sisteme işler. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const member = await currentAccess(req)
  if (!member) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  if (!permits(member, 'ilan.goruntule')) return NextResponse.json({ error: 'Yetkiniz yok' }, { status: 403 })
  const { id } = await params
  const property = await prisma.property.findUnique({ where: { id }, select: { id: true } })
  if (!property) return NextResponse.json({ error: 'İlan bulunamadı' }, { status: 404 })
  let input
  try {
    input = parseShowingFeedbackInput(await req.json().catch(() => null))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz veri' }, { status: 400 })
  }
  const row = await prisma.showingFeedback.create({
    data: { ...input, propertyId: id, officeId: member.officeId, createdById: member.id },
    select: showingFeedbackSelect,
  })
  return NextResponse.json({ item: serializeShowingFeedback(row) }, { status: 201 })
}
