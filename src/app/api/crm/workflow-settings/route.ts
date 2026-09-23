import { NextRequest, NextResponse } from 'next/server'
import { currentAccess, isAdmin } from '@/lib/access-control'
import { prisma } from '@/lib/db'
import { workflowSettings, runCrmAutomation } from '@/lib/crm-automation'
export async function GET(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !isAdmin(actor.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  return NextResponse.json(await workflowSettings())
}
export async function PUT(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !isAdmin(actor.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  const b = await req.json()
  if (!['followupHours','leadHours','escalateHours'].every(k => Number.isInteger(b[k]) && b[k] >= 1 && b[k] <= 720) || !Array.isArray(b.advisorIds) || b.advisorIds.some((id: unknown) => typeof id !== 'string')) return NextResponse.json({ error: 'Süreler 1–720 saat olmalı' }, { status: 400 })
  const advisorIds = [...new Set(b.advisorIds)] as string[]
  if (await prisma.user.count({ where: { id: { in: advisorIds }, isActive: true } }) !== advisorIds.length) return NextResponse.json({ error: 'Aktif üyeler seçin' }, { status: 400 })
  if (b.autoAssign && !advisorIds.length) return NextResponse.json({ error: 'Dağıtım için en az bir danışman seçin' }, { status: 400 })
  const data = { enabled: b.enabled === true, autoAssign: b.autoAssign === true, followupHours: b.followupHours, leadHours: b.leadHours, escalateHours: b.escalateHours, advisorIds }
  await prisma.crmAccessPolicy.upsert({ where: { id: 'workflows' }, create: { id: 'workflows', data }, update: { data } })
  return NextResponse.json(data)
}
export async function POST(req: NextRequest) {
  const actor = await currentAccess(req)
  if (!actor || !isAdmin(actor.role)) return NextResponse.json({ error: 'Yönetici yetkisi gerekli' }, { status: 403 })
  return NextResponse.json(await runCrmAutomation())
}
