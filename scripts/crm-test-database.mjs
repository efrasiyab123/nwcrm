import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'
import { readFile, mkdir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
await mkdir('.cache/crm-test-runtime', { recursive: true })
const schemaResult = spawnSync(
  process.execPath,
  [
    'node_modules/prisma/build/index.js',
    'migrate',
    'diff',
    '--from-empty',
    '--to-schema',
    'prisma/schema.prisma',
    '--script',
    '--output',
    '.cache/crm-test-runtime/schema.sql',
  ],
  { stdio: 'inherit', windowsHide: true },
)
if (schemaResult.status !== 0) throw new Error('Test schema generation failed')
import { hash } from 'bcryptjs'
const db = await PGlite.create()
await db.exec(await readFile('.cache/crm-test-runtime/schema.sql', 'utf8'))
const password = await hash('LocalDemo!2026', 10)
await db.query(
  `INSERT INTO "User" (id,email,"passwordHash","firstName","lastName",role,"isActive","updatedAt") VALUES ('demo-agent','demo@nwcrm.local',$1,'Demo','Danışman','Admin',true,NOW())`,
  [password],
)
await db.query(
  `INSERT INTO "Customer" (id,"adSoyad",telefon,email,durum,"updatedAt") VALUES ('demo-customer','Ahmet Yılmaz (Test)','05000000000','ahmet@example.test','Aktif',NOW())`,
)
for (let i = 1; i <= 5; i++)
  await db.query(
    `INSERT INTO "Property" (id,title,type,"propertyType",status,price,currency,city,district,latitude,longitude,"updatedAt") VALUES ($1,$2,'Satilik','Daire','Active',$3,'TRY','Konya','Selçuklu',$4,$5,NOW())`,
    [
      `demo-property-${i}`,
      ['', 'Selçuklu Bahçe Katı', 'Meram Aile Dairesi', 'Yazır Ferah 3+1', 'Bosna Yatırımlık Daire', 'Sille Manzaralı Ev'][i],
      3000000 + i * 250000,
      37.8714 + i * 0.008,
      32.4846 + i * 0.005,
    ],
  )
// Same headquarters backfill as migration 20261015120000_franchise_offices.
await db.query(`INSERT INTO "Office" (id,name,city,"isHeadquarters","updatedAt") VALUES ('office-hq','Konya Merkez','Konya',true,NOW())`)
for (const table of ['User', 'Customer', 'Property']) await db.query(`UPDATE "${table}" SET "officeId"='office-hq' WHERE "officeId" IS NULL`)
const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 55432, maxConnections: 10 })
await server.start()
console.log('Isolated CRM database ready on 127.0.0.1:55432')
