import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { validatePushSubscription } from '@/lib/reminder-rules'
import { pushConfiguration } from '@/lib/reminder-dispatch'
export async function POST(req: NextRequest) {
  try {
    const user = await crmCurrentMember(req)
    if (!user) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = await req.json().catch(() => null)
    if (body?.action === 'status' && typeof body.endpoint === 'string') {
      const subscription = await prisma.crmPushSubscription.findFirst({ where: { endpoint: body.endpoint, userId: user.id }, select: { id: true } })
      return NextResponse.json({ enabled: !!subscription })
    }
    if (!pushConfiguration().ready) return NextResponse.json({ error: 'Sunucuda cihaz bildirimi henüz yapılandırılmadı.' }, { status: 503 })
    let data
    try {
      data = validatePushSubscription(body)
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : 'Geçersiz abonelik' }, { status: 400 })
    }
    // One browser subscription belongs to one signed-in member at a time.
    await prisma.crmPushSubscription.upsert({
      where: { endpoint: data.endpoint },
      create: { ...data, userId: user.id },
      update: { ...data, userId: user.id },
    })
    return NextResponse.json({ enabled: true })
  } catch {
    return NextResponse.json({ error: 'Cihaz bildirimleri kaydedilemedi' }, { status: 500 })
  }
}
export async function DELETE(req: NextRequest) {
  try {
    const user = await crmCurrentMember(req)
    if (!user) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = await req.json().catch(() => null)
    if (typeof body?.endpoint !== 'string') return NextResponse.json({ error: 'Cihaz aboneliği gerekli' }, { status: 400 })
    await prisma.crmPushSubscription.deleteMany({ where: { endpoint: body.endpoint, userId: user.id } })
    return NextResponse.json({ enabled: false })
  } catch {
    return NextResponse.json({ error: 'Cihaz bildirimi kapatılamadı' }, { status: 500 })
  }
}
