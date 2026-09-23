import { config } from 'dotenv'
config({ path: '.env.push.local', quiet: true })
const secret = process.env.REMINDER_CRON_SECRET || ''
if (secret.length < 32) throw new Error('REMINDER_CRON_SECRET (at least 32 characters) is required')
const base = new URL(process.env.REMINDER_APP_URL || 'http://127.0.0.1:3000')
if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Invalid REMINDER_APP_URL')
const url = new URL('/api/reminders/dispatch', base)
let stopped = false
process.on('SIGTERM', () => {
  stopped = true
})
process.on('SIGINT', () => {
  stopped = true
})
console.log('Reminder worker started; polling every 30 seconds.')
while (!stopped) {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(60000),
      redirect: 'error',
    })
    if (!response.ok) console.error(`Reminder dispatch HTTP ${response.status}`)
    else {
      const result = await response.json()
      const delivery = result.push || result
      if (delivery.sent || delivery.failed || delivery.removed || result.automation?.created) console.log(JSON.stringify(result))
    }
  } catch (error) {
    console.error('Reminder service unavailable:', error.name)
  }
  if (!stopped) await new Promise((resolve) => setTimeout(resolve, 30000))
}
