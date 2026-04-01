import { prisma } from '@/lib/db'

type SmartMatchDelegate = {
  findMany: (...args: any[]) => Promise<any>
  update: (...args: any[]) => Promise<any>
  upsert: (...args: any[]) => Promise<any>
}

type SmartMatchActionLogDelegate = {
  create: (...args: any[]) => Promise<any>
}

export function getSmartMatchDelegate(): SmartMatchDelegate {
  const db = prisma as unknown as { smartMatch?: SmartMatchDelegate }
  if (!db.smartMatch) {
    throw new Error('SMART_MATCH_NOT_READY')
  }
  return db.smartMatch
}

export function getSmartMatchActionLogDelegate(): SmartMatchActionLogDelegate {
  const db = prisma as unknown as { smartMatchActionLog?: SmartMatchActionLogDelegate }
  if (!db.smartMatchActionLog) {
    throw new Error('SMART_MATCH_NOT_READY')
  }
  return db.smartMatchActionLog
}
