import { mkdir, readFile, writeFile } from 'fs/promises'
import path from 'path'

type StoredChatGroup = {
  id: string
  name: string
  description?: string
  createdBy: string
  createdAt: string
  members: string[]
}

const STORE_DIR = path.join(process.cwd(), '.analytics')
const STORE_FILE = path.join(STORE_DIR, 'chat-groups.json')

async function ensureStore() {
  await mkdir(STORE_DIR, { recursive: true })
  try {
    await readFile(STORE_FILE, 'utf-8')
  } catch {
    await writeFile(STORE_FILE, '[]', 'utf-8')
  }
}

async function readGroups(): Promise<StoredChatGroup[]> {
  await ensureStore()
  try {
    const raw = await readFile(STORE_FILE, 'utf-8')
    const parsed = JSON.parse(raw) as StoredChatGroup[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

async function writeGroups(groups: StoredChatGroup[]) {
  await ensureStore()
  await writeFile(STORE_FILE, JSON.stringify(groups), 'utf-8')
}

export async function listGroupsForUser(userId: string) {
  const groups = await readGroups()
  return groups
    .map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description || '',
      createdBy: g.createdBy,
      isAdmin: g.createdBy === userId,
      createdAt: g.createdAt,
      memberCount: g.members.length,
      joined: g.members.includes(userId),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

export async function createGroup(input: { name: string; description?: string; userId: string }) {
  const groups = await readGroups()
  const group: StoredChatGroup = {
    id: `grp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name,
    description: input.description || '',
    createdBy: input.userId,
    createdAt: new Date().toISOString(),
    members: [input.userId],
  }
  groups.push(group)
  await writeGroups(groups)
  return group
}

export async function joinGroup(groupId: string, userId: string) {
  const groups = await readGroups()
  const idx = groups.findIndex((g) => g.id === groupId)
  if (idx < 0) return null
  const set = new Set(groups[idx].members)
  set.add(userId)
  groups[idx].members = Array.from(set)
  await writeGroups(groups)
  return groups[idx]
}

export async function leaveGroup(groupId: string, userId: string) {
  const groups = await readGroups()
  const idx = groups.findIndex((g) => g.id === groupId)
  if (idx < 0) return null
  groups[idx].members = groups[idx].members.filter((m) => m !== userId)
  await writeGroups(groups)
  return groups[idx]
}

export async function addMemberToGroup(groupId: string, userId: string) {
  return joinGroup(groupId, userId)
}

export async function getGroupById(groupId: string) {
  const groups = await readGroups()
  return groups.find((g) => g.id === groupId) || null
}
