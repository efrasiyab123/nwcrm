const { writeFileSync } = require('node:fs')
const { randomBytes } = require('node:crypto')
const webpush = require('web-push')
const keys = webpush.generateVAPIDKeys()
// Never overwrite existing keys: changing them invalidates device subscriptions.
try {
  writeFileSync(
    '.env.push.local',
    [
      `VAPID_PUBLIC_KEY=${keys.publicKey}`,
      `VAPID_PRIVATE_KEY=${keys.privateKey}`,
      'VAPID_SUBJECT=https://crm.newworldemlak.com.tr',
      `REMINDER_CRON_SECRET=${randomBytes(32).toString('hex')}`,
      'REMINDER_APP_URL=http://127.0.0.1:3000',
      '',
    ].join('\n'),
    { flag: 'wx', mode: 0o600 },
  )
  console.log(
    'Push keys saved in ignored .env.push.local. Existing environment files were not changed. Restart the local app, then run npm run reminders:worker.',
  )
} catch (error) {
  if (error.code === 'EEXIST') console.log('.env.push.local already exists; existing keys preserved.')
  else throw error
}
