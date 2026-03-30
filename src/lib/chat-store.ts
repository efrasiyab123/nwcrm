import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

export type StoredChatMessage = {
  id: string
  fromUserId: string
  toUserId: string
  text: string
  sentOn: string
}

const CHAT_DIR = path.join(process.cwd(), '.analytics')
const CHAT_FILE = path.join(CHAT_DIR, 'chat-messages.json')

async function ensureStore() {
  await mkdir(CHAT_DIR, { recursive: true })
  try {
    await readFile(CHAT_FILE, 'utf-8')
  } catch {
    await writeFile(CHAT_FILE, '[]', 'utf-8')
  }
}

async function readAllMessages() {
  await ensureStore()
  try {
    const raw = await readFile(CHAT_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as StoredChatMessage[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeAllMessages(messages: StoredChatMessage[]) {
  await ensureStore()
  await writeFile(CHAT_FILE, JSON.stringify(messages), 'utf-8')
}

export async function listConversation(userA: string, userB: string) {
  const all = await readAllMessages()
  return all
    .filter((m) => (m.fromUserId === userA && m.toUserId === userB) || (m.fromUserId === userB && m.toUserId === userA))
    .sort((a, b) => new Date(a.sentOn).getTime() - new Date(b.sentOn).getTime())
}

export async function appendChatMessage(input: Omit<StoredChatMessage, 'id' | 'sentOn'>) {
  const all = await readAllMessages()
  const message: StoredChatMessage = {
    id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sentOn: new Date().toISOString(),
    ...input,
  }
  all.push(message)
  await writeAllMessages(all.slice(-10000))
  return message
}

export async function listIncomingMessages(userId: string) {
  const all = await readAllMessages()
  return all
    .filter((m) => m.toUserId === userId)
    .sort((a, b) => new Date(b.sentOn).getTime() - new Date(a.sentOn).getTime())
}

export async function listLatestContactMessages(currentUserId: string) {
  const all = await readAllMessages()
  const related = all.filter((m) => m.fromUserId === currentUserId || m.toUserId === currentUserId)
  const latestMap = new Map<string, StoredChatMessage>()

  for (const item of related) {
    const peerId = item.fromUserId === currentUserId ? item.toUserId : item.fromUserId
    const prev = latestMap.get(peerId)
    if (!prev || new Date(item.sentOn).getTime() > new Date(prev.sentOn).getTime()) {
      latestMap.set(peerId, item)
    }
  }

  return latestMap
}
