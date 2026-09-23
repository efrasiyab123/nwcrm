import { NextRequest, NextResponse } from 'next/server'
import { crmCurrentMember } from '@/lib/crm-current-member'
import { prisma } from '@/lib/db'
import { listTasks } from '@/lib/task-store'
import { dueReminders, REMINDER_MINUTES } from '@/lib/reminder-rules'
import { pushConfiguration } from '@/lib/reminder-dispatch'
export async function GET(req: NextRequest) {
  try {
    const user = await crmCurrentMember(req)
    if (!user) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const [prefs, tasks, worker] = await Promise.all([
      prisma.crmReminderPreference.findUnique({ where: { userId: user.id } }),
      listTasks(),
      prisma.crmReminderWorker.findUnique({ where: { id: 'main' } }),
    ])
    const config = pushConfiguration()
    return NextResponse.json({
      userId: user.id,
      minutes: prefs?.minutes || 15,
      publicKey: config.ready ? config.publicKey : null,
      workerHealthy: !!worker && Date.now() - worker.lastRunAt.getTime() < 180000,
      items: dueReminders(tasks, user.id, prefs?.minutes || 15),
    })
  } catch (e) {
    console.error('Reminders GET', e)
    return NextResponse.json({ error: 'Hatırlatmalar yüklenemedi' }, { status: 500 })
  }
}
export async function PATCH(req: NextRequest) {
  try {
    const user = await crmCurrentMember(req)
    if (!user) return NextResponse.json({ error: 'Oturum gerekli' }, { status: 401 })
    const body = await req.json().catch(() => null)
    if (!body || !REMINDER_MINUTES.includes(body.minutes)) return NextResponse.json({ error: '5, 15, 30 veya 60 dakika seçin' }, { status: 400 })
    await prisma.crmReminderPreference.upsert({
      where: { userId: user.id },
      create: { userId: user.id, minutes: body.minutes },
      update: { minutes: body.minutes },
    })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Tercih kaydedilemedi' }, { status: 500 })
  }
}
