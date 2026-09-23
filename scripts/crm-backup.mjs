import { spawn } from 'node:child_process'
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'
const url = new URL(process.env.DATABASE_URL || '')
if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('PostgreSQL DATABASE_URL gerekli')
const directory = path.resolve(process.env.CRM_BACKUP_DIR || '.backups')
await mkdir(directory, { recursive: true })
const output = path.join(directory, `nwcrm-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`)
const env = {
  ...process.env,
  PGHOST: url.hostname,
  PGPORT: url.port || '5432',
  PGUSER: decodeURIComponent(url.username),
  PGPASSWORD: decodeURIComponent(url.password),
  PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
}
if (url.searchParams.get('sslmode')) env.PGSSLMODE = url.searchParams.get('sslmode')
await new Promise((resolve, reject) => {
  const child = spawn('pg_dump', ['--format=custom', '--no-owner', '--no-acl', `--file=${output}`], {
    env,
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  child.on('error', () => reject(new Error('pg_dump bulunamadı. PostgreSQL istemci araçlarını kurun.')))
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('Yedek alınamadı; bağlantı ve disk izinlerini kontrol edin.'))))
})
const file = await stat(output)
if (file.size === 0) throw new Error('Yedek dosyası boş')
console.log(`Veritabanı yedeği oluşturuldu: ${output}`)
console.log('public/uploads içeriğini de aynı yedekleme planına dahil edin. Geri yükleme provasını ayrı bir veritabanında yapın.')
