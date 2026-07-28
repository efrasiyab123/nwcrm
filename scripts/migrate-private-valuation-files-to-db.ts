/**
 * Eski sunucuda çalıştır: diskteki özel ekspertiz dosyalarını DB `fileData` kolonuna yazar.
 *
 *   npx prisma migrate deploy
 *   npx tsx scripts/migrate-private-valuation-files-to-db.ts
 */
import { prisma } from '../src/lib/db'
import {
  readPrivateValuationDocumentBytes,
  resolvePrivateValuationFilePath,
} from '../src/lib/private-valuation-uploads'

const BATCH = 25

async function main() {
  const docs = await prisma.privateValuationDocument.findMany({
    where: { fileData: null },
    select: {
      id: true,
      fileName: true,
      filePath: true,
    },
    orderBy: { uploadedAt: 'asc' },
  })

  console.log(`Aday kayıt (fileData boş): ${docs.length}`)

  let migrated = 0
  let missing = 0
  let failed = 0

  for (let i = 0; i < docs.length; i += BATCH) {
    const chunk = docs.slice(i, i + BATCH)
    for (const doc of chunk) {
      try {
        const bytes = await readPrivateValuationDocumentBytes({
          filePath: doc.filePath,
          fileData: null,
        })
        if (!bytes || bytes.length === 0) {
          const abs = resolvePrivateValuationFilePath(doc.filePath)
          console.warn(`  MISSING ${doc.id} path=${doc.filePath} resolved=${abs ?? 'null'}`)
          missing += 1
          continue
        }

        await prisma.privateValuationDocument.update({
          where: { id: doc.id },
          data: {
            fileData: bytes,
            fileSize: bytes.length,
          },
        })
        migrated += 1
        console.log(`  OK ${doc.id} (${bytes.length} bytes) ${doc.fileName}`)
      } catch (err) {
        failed += 1
        console.error(`  FAIL ${doc.id}`, err)
      }
    }
  }

  console.log('\nÖzet:')
  console.log(`  migrated: ${migrated}`)
  console.log(`  missing:  ${missing}`)
  console.log(`  failed:   ${failed}`)
}

main()
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
