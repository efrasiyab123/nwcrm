import { NextRequest, NextResponse } from 'next/server'
import { currentAccess } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { normalizeDashboardLayout } from '@/lib/dashboard-layout'
export async function PUT(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
  try {
    const body = await req.text()
    if (body.length > 10000) return NextResponse.json({ error: 'Düzen çok büyük' }, { status: 400 })
    const data = normalizeDashboardLayout(JSON.parse(body))
    await prisma.crmAccessPolicy.upsert({ where: { id: `dashboard:${actor.id}` }, create: { id: `dashboard:${actor.id}`, data }, update: { data } })
    return NextResponse.json(data)
  } catch {
    return NextResponse.json({ error: 'Düzen kaydedilemedi. Tekrar deneyin.' }, { status: 400 })
  }
}
