// Local development database: PGlite (Postgres in Node) kept on disk in .cache/dev-db.
// No Docker or Postgres install needed. Usage: `npm run db:local` in its own terminal,
// with DATABASE_URL="postgresql://nwcrm:nwcrm@localhost:5433/nw" in .env.local.
// After schema.prisma changes, run `npx prisma db push` while this is running.
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { mkdir, readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { hash } from 'bcryptjs'

const DATA_DIR = '.cache/dev-db'
const PORT = Number(process.env.DEV_DB_PORT || 5433)

await mkdir('.cache', { recursive: true })
const db = await PGlite.create({ dataDir: DATA_DIR })

const { rows } = await db.query(`SELECT to_regclass('public."User"') IS NOT NULL AS ready`)
if (!rows[0].ready) {
  console.log('Yeni local veritabanı hazırlanıyor (ilk çalıştırma)...')
  const result = spawnSync(
    process.execPath,
    ['node_modules/prisma/build/index.js', 'migrate', 'diff', '--from-empty', '--to-schema', 'prisma/schema.prisma', '--script', '--output', '.cache/dev-db-schema.sql'],
    { stdio: 'inherit', windowsHide: true },
  )
  if (result.status !== 0) throw new Error('Şema SQL üretilemedi')
  await db.exec(await readFile('.cache/dev-db-schema.sql', 'utf8'))

  await db.query(`INSERT INTO "Office" (id,name,city,"isHeadquarters","updatedAt") VALUES ('office-hq','Konya Merkez','Konya',true,NOW())`)
  await db.query(
    `INSERT INTO "User" (id,email,"passwordHash","firstName","lastName",role,"isActive","officeId","updatedAt")
     VALUES ('local-admin','admin@nwcrm.local',$1,'Local','Admin','Admin',true,'office-hq',NOW())`,
    [await hash('Local123!', 10)],
  )
  console.log('Hazır. Giriş: admin@nwcrm.local / Local123!')
}

const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: PORT, maxConnections: 10 })
await server.start()
console.log(`Local CRM veritabanı çalışıyor: 127.0.0.1:${PORT} (veri: ${DATA_DIR}) — kapatmak için Ctrl+C`)

const stop = async () => {
  await server.stop()
  await db.close()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
