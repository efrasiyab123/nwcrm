import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; crmSchemaVersion?: number }

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  const pool = new Pool({
    connectionString,
    max: Math.max(1, Number(process.env.DATABASE_POOL_SIZE) || 10),
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000,
    // BYTEA (özel ekspertiz dosyaları / PDF) okuma-yazma 10s'yi aşabiliyor
    query_timeout: 60000,
    statement_timeout: 60000,
  })
  const adapter = new PrismaPg(pool, {
    disposeExternalPool: true,
    onPoolError: (error) => console.error('Database pool connection error:', error.message),
  })
  return new PrismaClient({ adapter })
}

const stale =
  globalForPrisma.crmSchemaVersion !== 7 ||
  !globalForPrisma.prisma ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).crmMeeting ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).leaseContract ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).notaryProcess ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).enforcementLien ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).contractorProject ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).customerPortalPackage ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).personnelActionLog ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).supplierDispatch ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).broadcastNotification ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).whatsappCarousel ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).office ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).customerOfficeShare ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).showingCertificate ||
  !(globalForPrisma.prisma as unknown as Record<string, unknown>).agendaNote
const prismaClient = stale ? createPrismaClient() : (globalForPrisma.prisma as PrismaClient)

if (process.env.NODE_ENV !== 'production') {
  if (stale && globalForPrisma.prisma) void globalForPrisma.prisma.$disconnect().catch(console.error)
  globalForPrisma.prisma = prismaClient
  globalForPrisma.crmSchemaVersion = 7
}

export const prisma = prismaClient
