import { runCrmAutomation } from '@/lib/crm-automation'
import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { dispatchReminders, pushConfiguration } from '@/lib/reminder-dispatch'
export const maxDuration = 60
export async function POST(req: NextRequest) {
  const secret = process.env.REMINDER_CRON_SECRET || ''
  const provided = (req.headers.get('authorization') || '').replace(/^Bearer /, '')
  if (secret.length < 32 || Buffer.byteLength(provided) !== Buffer.byteLength(secret) || !timingSafeEqual(Buffer.from(provided), Buffer.from(secret)))
    return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })

  try {
    const automation = await runCrmAutomation()
    return NextResponse.json({ automation, push: pushConfiguration().ready ? await dispatchReminders() : { configured: false } })
  } catch (e) {
    console.error('Reminder dispatch failed', e instanceof Error ? e.name : 'Error')
    return NextResponse.json({ error: 'Reminder dispatch failed' }, { status: 500 })
  }
}
