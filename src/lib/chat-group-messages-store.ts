import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

export type StoredGroupMessage = {
  id: string
  groupId: string
  fromUserId: string
  text: string
  sentOn: string
}

const STORE_DIR = path.join(process.cwd(), '.analytics')
const STORE_FILE = path.join(STORE_DIR, 'chat-group-messages.json')

async function ensureStore() {
  await mkdir(STORE_DIR, { recursive: true })
  try {
    await readFile(STORE_FILE, 'utf-8')
  } catch {
    await writeFile(STORE_FILE, '[]', 'utf-8')
  }
}

async function readMessages(): Promise<StoredGroupMessage[]> {
  await ensureStore()
  try {
    const raw = await readFile(STORE_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as StoredGroupMessage[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeMessages(messages: StoredGroupMessage[]) {
  await ensureStore()
  await writeFile(STORE_FILE, JSON.stringify(messages), 'utf-8')
}

export async function listGroupMessages(groupId: string) {
  const all = await readMessages()
  return all
    .filter((m) => m.groupId === groupId)
    .sort((a, b) => new Date(a.sentOn).getTime() - new Date(b.sentOn).getTime())
}

export async function appendGroupMessage(input: { groupId: string; fromUserId: string; text: string }) {
  const all = await readMessages()
  const message: StoredGroupMessage = {
    id: `gm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sentOn: new Date().toISOString(),
    groupId: input.groupId,
    fromUserId: input.fromUserId,
    text: input.text,
  }
  all.push(message)
  await writeMessages(all.slice(-20000))
  return message
}
