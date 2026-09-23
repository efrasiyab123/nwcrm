import webpush from 'web-push'
import { prisma } from './db'
import { listTasks } from './task-store'
import { dueReminders, validatePushSubscription } from './reminder-rules'
export function pushConfiguration() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || '',
    privateKey = process.env.VAPID_PRIVATE_KEY || '',
    subject = process.env.VAPID_SUBJECT || ''
  return { publicKey, privateKey, subject, ready: !!(publicKey && privateKey && /^(mailto:|https:\/\/)/.test(subject)) }
}
export type PushSender = (subscription: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string) => Promise<unknown>
export async function dispatchReminders(sendOverride?: PushSender, now = Date.now()) {
  const config = pushConfiguration()
  if (!config.ready && !sendOverride) throw new Error('Push configuration missing')
  const send: PushSender =
    sendOverride ||
    ((sub, payload) =>
      webpush.sendNotification(sub, payload, {
        vapidDetails: { subject: config.subject, publicKey: config.publicKey, privateKey: config.privateKey },
        TTL: 900,
        urgency: 'high',
        timeout: 8000,
      }))
  const [tasks, subscriptions] = await Promise.all([
    listTasks(),
    prisma.crmPushSubscription.findMany({ where: { user: { isActive: true } }, include: { user: { select: { reminderPreference: true } } } }),
  ])
  let sent = 0,
    failed = 0,
    removed = 0,
    skipped = 0
  const started = Date.now()
  for (const sub of subscriptions) {
    for (const reminder of dueReminders(tasks, sub.userId, sub.user.reminderPreference?.minutes || 15, now)) {
      if (Date.now() - started > 45000) break
      const key = { subscriptionId: sub.id, reminderKey: reminder.key }
      await prisma.crmReminderDelivery.upsert({
        where: { subscriptionId_reminderKey: key },
        create: { ...key, lockedUntil: new Date(0) },
        update: {},
      })
      const claimed = await prisma.crmReminderDelivery.updateMany({
        where: { ...key, deliveredAt: null, lockedUntil: { lte: new Date(now) }, attempts: { lt: 5 } },
        data: { lockedUntil: new Date(Date.now() + 60000), attempts: { increment: 1 } },
      })
      if (!claimed.count) {
        skipped++
        continue
      }
      // Recheck assignments/status and subscription ownership immediately before delivery.
      const [latestTasks, currentSub] = await Promise.all([
        listTasks(),
        prisma.crmPushSubscription.findFirst({ where: { id: sub.id, userId: sub.userId, user: { isActive: true } } }),
      ])
      if (!currentSub || !dueReminders(latestTasks, sub.userId, sub.user.reminderPreference?.minutes || 15).some((r) => r.key === reminder.key)) {
        await prisma.crmReminderDelivery.deleteMany({ where: key })
        skipped++
        continue
      }
      try {
        validatePushSubscription({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } })
        // Keep lock-screen contents private. Task details are shown after opening the CRM.
        await send(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({
            title: reminder.stage === 'soon' ? 'Yaklaşan göreviniz var' : 'Görevinizin zamanı geldi',
            body: 'Atandığınız işin ayrıntılarını görmek için takvimi açın.',
            tag: reminder.key,
            url: reminder.url,
          }),
        )
        await prisma.crmReminderDelivery.updateMany({ where: key, data: { deliveredAt: new Date() } })
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) {
          await prisma.crmPushSubscription.deleteMany({ where: { id: sub.id } })
          removed++
          break
        }
        await prisma.crmReminderDelivery.updateMany({ where: key, data: { lockedUntil: new Date(Date.now() + 60000) } })
        failed++
        console.warn('Reminder push failed', code || 'transport')
      }
    }
  }
  await prisma.crmReminderDelivery.deleteMany({ where: { createdAt: { lt: new Date(now - 30 * 86400000) } } })
  await prisma.crmReminderWorker.upsert({ where: { id: 'main' }, create: { id: 'main', lastRunAt: new Date() }, update: { lastRunAt: new Date() } })
  return { sent, failed, removed, skipped }
}
