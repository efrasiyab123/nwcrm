import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

type VisitEntry = {
  ts: string
  path: string
  referrer?: string
  sessionId: string
}

const ANALYTICS_DIR = path.join(process.cwd(), '.analytics')
const ANALYTICS_FILE = path.join(ANALYTICS_DIR, 'visits.json')

async function ensureStore() {
  await mkdir(ANALYTICS_DIR, { recursive: true })
  try {
    await readFile(ANALYTICS_FILE, 'utf-8')
  } catch {
    await writeFile(ANALYTICS_FILE, '[]', 'utf-8')
  }
}

async function readEntries(): Promise<VisitEntry[]> {
  await ensureStore()
  try {
    const raw = await readFile(ANALYTICS_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as VisitEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeEntries(entries: VisitEntry[]) {
  await ensureStore()
  await writeFile(ANALYTICS_FILE, JSON.stringify(entries), 'utf-8')
}

export async function trackVisit(entry: VisitEntry) {
  const entries = await readEntries()
  entries.push(entry)
  const keep = entries.slice(-5000)
  await writeEntries(keep)
}

export async function getVisitAnalytics() {
  const entries = await readEntries()
  const totalVisits = entries.length
  const uniqueSessions = new Set(entries.map((e) => e.sessionId)).size

  const byPathMap = new Map<string, number>()
  const byReferrerMap = new Map<string, number>()

  for (const entry of entries) {
    byPathMap.set(entry.path, (byPathMap.get(entry.path) || 0) + 1)
    const ref = entry.referrer && entry.referrer.trim() ? entry.referrer : 'direct'
    byReferrerMap.set(ref, (byReferrerMap.get(ref) || 0) + 1)
  }

  const topPaths = Array.from(byPathMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key, count]) => ({ key, count }))

  const topReferrers = Array.from(byReferrerMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key, count]) => ({ key, count }))

  return {
    totalVisits,
    uniqueSessions,
    repeatVisits: Math.max(0, totalVisits - uniqueSessions),
    topPaths,
    topReferrers,
  }
}
